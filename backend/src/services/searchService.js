const { pool } = require('../config/db');
const { E } = require('../utils/AppError');
const { localNow } = require('../utils/time');
const tokenService = require('./tokenService');

const fmtDistance = (m) => (m == null ? null : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

async function categories() {
  const [rows] = await pool.query('SELECT id, name, slug, icon FROM categories ORDER BY id');
  return rows;
}
async function areas() {
  const [rows] = await pool.query('SELECT id, city, name, latitude, longitude FROM areas ORDER BY city, name');
  return rows;
}

/**
 * Nearby search. Centre point = browser GPS (lat/lng) OR a manually chosen area (areaId).
 * Only APPROVED + active businesses and active branches are returned.
 * Distance = MySQL ST_Distance_Sphere (straight-line, metres) - NOT road distance.
 */
async function searchBusinesses(q) {
  let { lat, lng } = q;
  let centreSource = lat !== undefined ? 'gps' : null;
  let city = q.city, area = q.area;
  if (q.areaId) {
    const [[a]] = await pool.query('SELECT * FROM areas WHERE id = ?', [q.areaId]);
    if (!a) throw E.badRequest('Unknown area', 'BAD_AREA');
    lat = a.latitude; lng = a.longitude; city = a.city; area = a.name; centreSource = 'area';
  }
  const hasCentre = lat !== undefined && lng !== undefined;
  const radiusM = q.radiusKm * 1000;
  const params = [];
  const dist = hasCentre ? 'ST_Distance_Sphere(POINT(b.longitude, b.latitude), POINT(?, ?))' : 'NULL';
  const selectParams = hasCentre ? [lng, lat] : [];

  let where = "WHERE b.is_active = 1 AND o.is_active = 1 AND o.verification_status = 'APPROVED'";
  if (q.category) { where += ' AND c.slug = ?'; params.push(q.category); }
  if (q.q) { where += ' AND (o.name LIKE ? OR b.name LIKE ? OR EXISTS (SELECT 1 FROM services s WHERE s.branch_id = b.id AND s.is_active = 1 AND s.name LIKE ?))'; const like = `%${q.q}%`; params.push(like, like, like); }
  if (hasCentre) {
    // Branches with coordinates must be inside the radius. Branches WITHOUT coordinates cannot be
    // distance-ranked: they are shown (distance unavailable) only when they match the chosen city/area.
    where += ` AND ((b.latitude IS NOT NULL AND ST_Distance_Sphere(POINT(b.longitude, b.latitude), POINT(?, ?)) <= ?)
                 OR (b.latitude IS NULL AND ${city ? 'b.city = ?' : '0=1'} ${area ? 'AND b.area = ?' : ''}))`;
    params.push(lng, lat, radiusM);
    if (city) params.push(city);
    if (city && area) params.push(area);
  } else {
    if (city) { where += ' AND b.city = ?'; params.push(city); }
    if (area) { where += ' AND b.area = ?'; params.push(area); }
  }
  const offset = (q.page - 1) * q.limit;
  const [rows] = await pool.query(
    `SELECT b.id branch_id, b.name branch_name, b.city, b.area, b.address, b.latitude, b.longitude, b.online_booking_enabled,
            o.id organisation_id, o.name organisation_name, o.description, o.is_government, o.is_demo, c.name category_name, c.slug category_slug,
            ${dist} AS distance_m, COUNT(*) OVER() AS total_rows
     FROM branches b JOIN organisations o ON o.id = b.organisation_id JOIN categories c ON c.id = o.category_id
     ${where} ORDER BY distance_m IS NULL, distance_m, o.name, b.name LIMIT ? OFFSET ?`,
    [...selectParams, ...params, q.limit, offset]);

  const ids = rows.map((r) => r.branch_id);
  const now = localNow();
  let hoursMap = {}, waitMap = {}, svcMap = {};
  if (ids.length) {
    const [h] = await pool.query('SELECT branch_id, opens_at, closes_at, is_closed FROM business_hours WHERE day_of_week = ? AND branch_id IN (?)', [now.dow, ids]);
    h.forEach((x) => { hoursMap[x.branch_id] = x; });
    const [w] = await pool.query("SELECT branch_id, COUNT(*) n FROM tokens WHERE queue_date = ? AND status = 'WAITING' AND branch_id IN (?) GROUP BY branch_id", [now.date, ids]);
    w.forEach((x) => { waitMap[x.branch_id] = x.n; });
    const [s] = await pool.query('SELECT branch_id, COUNT(*) n, SUM(online_booking_enabled) online FROM services WHERE is_active = 1 AND branch_id IN (?) GROUP BY branch_id', [ids]);
    s.forEach((x) => { svcMap[x.branch_id] = x; });
  }
  const items = rows.map((r) => {
    const h = hoursMap[r.branch_id];
    const openNow = !!h && !h.is_closed && h.opens_at && h.closes_at && now.time >= h.opens_at && now.time < h.closes_at;
    return {
      branchId: r.branch_id, branchName: r.branch_name, city: r.city, area: r.area, address: r.address,
      organisationId: r.organisation_id, organisationName: r.organisation_name, description: r.description,
      category: { name: r.category_name, slug: r.category_slug },
      isGovernment: !!r.is_government, isDemo: !!r.is_demo,
      distanceMeters: r.distance_m == null ? null : Math.round(r.distance_m),
      distanceText: fmtDistance(r.distance_m), distanceUnavailable: hasCentre && r.distance_m == null,
      hasCoordinates: r.latitude != null,
      openNow, todayHours: h && !h.is_closed ? `${h.opens_at.slice(0, 5)} - ${h.closes_at.slice(0, 5)}` : 'Closed today',
      onlineBookingAvailable: !!r.online_booking_enabled && Number(svcMap[r.branch_id]?.online || 0) > 0,
      serviceCount: Number(svcMap[r.branch_id]?.n || 0), waitingNow: waitMap[r.branch_id] || 0,
      // Verified badge only exists because the query returns APPROVED businesses exclusively.
      verified: true,
    };
  });
  const total = rows.length ? Number(rows[0].total_rows) : 0;
  return {
    items, page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit),
    searchCentre: hasCentre ? { lat: Number(lat), lng: Number(lng), source: centreSource, radiusKm: q.radiusKm, city: city || null, area: area || null } : null,
    notice: hasCentre ? 'Distances are approximate straight-line distances, not road or travel distance.' : null,
  };
}

async function publicProfile(orgId) {
  const [[o]] = await pool.query(
    `SELECT o.*, c.name category_name, c.slug category_slug FROM organisations o JOIN categories c ON c.id = o.category_id
     WHERE o.id = ? AND o.is_active = 1 AND o.verification_status = 'APPROVED'`, [orgId]);
  if (!o) throw E.notFound('Business not found');
  const [branches] = await pool.query('SELECT * FROM branches WHERE organisation_id = ? AND is_active = 1 ORDER BY name', [orgId]);
  const now = localNow();
  const out = [];
  for (const b of branches) {
    const [hours] = await pool.query('SELECT day_of_week, opens_at, closes_at, is_closed FROM business_hours WHERE branch_id = ? ORDER BY day_of_week', [b.id]);
    const [services] = await pool.query('SELECT * FROM services WHERE branch_id = ? AND is_active = 1 ORDER BY name', [b.id]);
    const svc = [];
    for (const s of services) {
      const a = await tokenService.availability(s.id);
      svc.push({ id: s.id, name: s.name, description: s.description, avgServiceMinutes: s.avg_service_minutes, onlineBookingEnabled: !!s.online_booking_enabled, ...a });
    }
    const [[ctr]] = await pool.query('SELECT COUNT(*) n FROM counters WHERE branch_id = ? AND is_active = 1', [b.id]);
    const today = hours.find((h) => h.day_of_week === now.dow);
    out.push({
      id: b.id, name: b.name, city: b.city, area: b.area, address: b.address, phone: b.phone,
      latitude: b.latitude, longitude: b.longitude, onlineBookingEnabled: !!b.online_booking_enabled, activeCounters: ctr.n,
      openNow: !!today && !today.is_closed && now.time >= today.opens_at && now.time < today.closes_at,
      hours: hours.map((h) => ({ dayOfWeek: h.day_of_week, isClosed: !!h.is_closed, opensAt: h.opens_at && h.opens_at.slice(0, 5), closesAt: h.closes_at && h.closes_at.slice(0, 5) })),
      services: svc,
    });
  }
  return {
    id: o.id, name: o.name, description: o.description, phone: o.phone, email: o.email, website: o.website,
    category: { name: o.category_name, slug: o.category_slug }, isGovernment: !!o.is_government, isDemo: !!o.is_demo, verified: true,
    disclaimer: o.is_government ? 'Government-type service listing. QueueSaathi is not officially integrated with, endorsed by, or affiliated with any government organisation unless explicitly stated.' : null,
    branches: out,
  };
}

module.exports = { categories, areas, searchBusinesses, publicProfile };
