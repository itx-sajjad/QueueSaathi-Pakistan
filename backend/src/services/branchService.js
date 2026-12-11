const { pool, withTransaction } = require('../config/db');
const { E } = require('../utils/AppError');
const { authorizeOrg, authorizeBranch, requireApproved } = require('./accessService');
const { audit } = require('./auditService');

const mapBranch = (b) => ({
  id: b.id, organisationId: b.organisation_id, name: b.name, city: b.city, area: b.area, address: b.address, phone: b.phone,
  latitude: b.latitude, longitude: b.longitude, onlineBookingEnabled: !!b.online_booking_enabled, isActive: !!b.is_active,
});
const mapService = (s) => ({
  id: s.id, organisationId: s.organisation_id, branchId: s.branch_id, name: s.name, description: s.description, codePrefix: s.code_prefix,
  avgServiceMinutes: s.avg_service_minutes, maxTokensPerDay: s.max_tokens_per_day, onlineBookingEnabled: !!s.online_booking_enabled, isActive: !!s.is_active,
});
const MANAGERS = ['OWNER', 'ORG_ADMIN'];
const ALL_MEMBERS = ['OWNER', 'ORG_ADMIN', 'COUNTER_STAFF'];

// ---- branches ----
async function listBranches(user, orgId) {
  const { member } = await authorizeOrg(user, orgId, ALL_MEMBERS, { allowSuper: true });
  let sql = 'SELECT * FROM branches WHERE organisation_id = ?'; const p = [orgId];
  if (member && member.member_role === 'COUNTER_STAFF') { sql += ' AND id = ?'; p.push(member.branch_id); }
  const [rows] = await pool.query(sql + ' ORDER BY name', p);
  return rows.map(mapBranch);
}

async function createBranch(user, orgId, b, ip) {
  const { org } = await authorizeOrg(user, orgId, MANAGERS);
  requireApproved(org);
  const id = await withTransaction(async (conn) => {
    const [r] = await conn.query(
      'INSERT INTO branches (organisation_id,name,city,area,address,phone,latitude,longitude,online_booking_enabled,is_active) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [orgId, b.name, b.city, b.area, b.address, b.phone || null, b.latitude ?? null, b.longitude ?? null, b.onlineBookingEnabled ? 1 : 0, b.isActive ? 1 : 0]);
    // Sensible editable default: Mon-Sat 09:00-17:00, Sunday closed.
    for (let d = 0; d < 7; d++) {
      await conn.query('INSERT INTO business_hours (branch_id, day_of_week, opens_at, closes_at, is_closed) VALUES (?,?,?,?,?)', [r.insertId, d, d === 0 ? null : '09:00:00', d === 0 ? null : '17:00:00', d === 0 ? 1 : 0]);
    }
    await audit(conn, { actorId: user.id, orgId, action: 'BRANCH_CREATED', entityType: 'branch', entityId: r.insertId, ip });
    return r.insertId;
  });
  const [[row]] = await pool.query('SELECT * FROM branches WHERE id = ?', [id]);
  return mapBranch(row);
}

async function updateBranch(user, branchId, b, ip) {
  const { branch } = await authorizeBranch(user, branchId, MANAGERS);
  await pool.query('UPDATE branches SET name=?, city=?, area=?, address=?, phone=?, latitude=?, longitude=?, online_booking_enabled=?, is_active=? WHERE id=?',
    [b.name, b.city, b.area, b.address, b.phone || null, b.latitude ?? null, b.longitude ?? null, b.onlineBookingEnabled ? 1 : 0, b.isActive ? 1 : 0, branchId]);
  await audit(null, { actorId: user.id, orgId: branch.organisation_id, action: 'BRANCH_UPDATED', entityType: 'branch', entityId: branchId, ip });
  const [[row]] = await pool.query('SELECT * FROM branches WHERE id = ?', [branchId]);
  return mapBranch(row);
}

// ---- hours ----
async function getHours(user, branchId) {
  await authorizeBranch(user, branchId, ALL_MEMBERS, { allowSuper: true });
  const [rows] = await pool.query('SELECT day_of_week, opens_at, closes_at, is_closed FROM business_hours WHERE branch_id = ? ORDER BY day_of_week', [branchId]);
  return rows.map((h) => ({ dayOfWeek: h.day_of_week, opensAt: h.opens_at && h.opens_at.slice(0, 5), closesAt: h.closes_at && h.closes_at.slice(0, 5), isClosed: !!h.is_closed }));
}
async function setHours(user, branchId, { hours }, ip) {
  const { branch } = await authorizeBranch(user, branchId, MANAGERS);
  await withTransaction(async (conn) => {
    for (const h of hours) {
      await conn.query(
        `INSERT INTO business_hours (branch_id, day_of_week, opens_at, closes_at, is_closed) VALUES (?,?,?,?,?)
         ON DUPLICATE KEY UPDATE opens_at = VALUES(opens_at), closes_at = VALUES(closes_at), is_closed = VALUES(is_closed)`,
        [branchId, h.dayOfWeek, h.isClosed ? null : h.opensAt, h.isClosed ? null : h.closesAt, h.isClosed ? 1 : 0]);
    }
    await audit(conn, { actorId: user.id, orgId: branch.organisation_id, action: 'HOURS_UPDATED', entityType: 'branch', entityId: branchId, ip });
  });
  return getHours(user, branchId);
}

// ---- services ----
async function listServices(user, branchId) {
  await authorizeBranch(user, branchId, ALL_MEMBERS, { allowSuper: true });
  const [rows] = await pool.query('SELECT * FROM services WHERE branch_id = ? ORDER BY name', [branchId]);
  return rows.map(mapService);
}
async function createService(user, branchId, s, ip) {
  const { org, branch } = await authorizeBranch(user, branchId, MANAGERS);
  requireApproved(org);
  const [r] = await pool.query(
    'INSERT INTO services (organisation_id,branch_id,name,description,code_prefix,avg_service_minutes,max_tokens_per_day,online_booking_enabled,is_active) VALUES (?,?,?,?,?,?,?,?,?)',
    [branch.organisation_id, branchId, s.name, s.description || null, s.codePrefix, s.avgServiceMinutes ?? null, s.maxTokensPerDay, s.onlineBookingEnabled ? 1 : 0, s.isActive ? 1 : 0]);
  await audit(null, { actorId: user.id, orgId: org.id, action: 'SERVICE_CREATED', entityType: 'service', entityId: r.insertId, ip });
  const [[row]] = await pool.query('SELECT * FROM services WHERE id = ?', [r.insertId]);
  return mapService(row);
}
async function updateService(user, serviceId, s, ip) {
  const [[svc]] = await pool.query('SELECT * FROM services WHERE id = ?', [serviceId]);
  if (!svc) throw E.notFound('Service not found');
  await authorizeBranch(user, svc.branch_id, MANAGERS);
  await pool.query('UPDATE services SET name=?, description=?, code_prefix=?, avg_service_minutes=?, max_tokens_per_day=?, online_booking_enabled=?, is_active=? WHERE id=?',
    [s.name, s.description || null, s.codePrefix, s.avgServiceMinutes ?? null, s.maxTokensPerDay, s.onlineBookingEnabled ? 1 : 0, s.isActive ? 1 : 0, serviceId]);
  await audit(null, { actorId: user.id, orgId: svc.organisation_id, action: 'SERVICE_UPDATED', entityType: 'service', entityId: serviceId, ip });
  const [[row]] = await pool.query('SELECT * FROM services WHERE id = ?', [serviceId]);
  return mapService(row);
}

// ---- counters ----
async function listCounters(user, branchId) {
  await authorizeBranch(user, branchId, ALL_MEMBERS, { allowSuper: true });
  const [rows] = await pool.query('SELECT id, branch_id, name, is_active FROM counters WHERE branch_id = ? ORDER BY name', [branchId]);
  return rows.map((c) => ({ id: c.id, branchId: c.branch_id, name: c.name, isActive: !!c.is_active }));
}
async function createCounter(user, branchId, c, ip) {
  const { org } = await authorizeBranch(user, branchId, MANAGERS);
  requireApproved(org);
  const [r] = await pool.query('INSERT INTO counters (branch_id, name, is_active) VALUES (?,?,?)', [branchId, c.name, c.isActive ? 1 : 0]);
  await audit(null, { actorId: user.id, orgId: org.id, action: 'COUNTER_CREATED', entityType: 'counter', entityId: r.insertId, ip });
  return { id: r.insertId, branchId, name: c.name, isActive: !!c.isActive };
}
async function updateCounter(user, counterId, c, ip) {
  const [[row]] = await pool.query('SELECT * FROM counters WHERE id = ?', [counterId]);
  if (!row) throw E.notFound('Counter not found');
  const { org } = await authorizeBranch(user, row.branch_id, MANAGERS);
  await pool.query('UPDATE counters SET name = ?, is_active = ? WHERE id = ?', [c.name, c.isActive ? 1 : 0, counterId]);
  await audit(null, { actorId: user.id, orgId: org.id, action: 'COUNTER_UPDATED', entityType: 'counter', entityId: counterId, ip });
  return { id: counterId, branchId: row.branch_id, name: c.name, isActive: !!c.isActive };
}

module.exports = { listBranches, createBranch, updateBranch, getHours, setHours, listServices, createService, updateService, listCounters, createCounter, updateCounter, mapBranch, mapService };
