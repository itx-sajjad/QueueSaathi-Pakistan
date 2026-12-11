const { pool, withTransaction } = require('../config/db');
const { E } = require('../utils/AppError');
const { localNow } = require('../utils/time');
const { authorizeBranch } = require('./accessService');
const { audit } = require('./auditService');
const notifications = require('./notificationService');
const realtime = require('../sockets/realtime');

const ACTIVE = ['WAITING', 'CALLED', 'SERVING'];
/** Permitted token state machine. Every transition is validated against this map on the server. */
const TRANSITIONS = {
  WAITING: ['CALLED', 'CANCELLED'],
  CALLED: ['SERVING', 'NO_SHOW', 'CANCELLED'],
  SERVING: ['COMPLETED'],
  COMPLETED: [], CANCELLED: [], NO_SHOW: [],
};
const STAFF_ROLES = ['OWNER', 'ORG_ADMIN', 'COUNTER_STAFF'];

const REASONS = {
  SERVICE_UNAVAILABLE: 'This service is not available.',
  NOT_APPROVED: 'This business is not currently listed.',
  BRANCH_INACTIVE: 'This branch is not currently active.',
  ONLINE_BOOKING_DISABLED: 'Online token booking is not enabled for this service. Please visit the branch.',
  CLOSED_TODAY: 'This branch is closed today.',
  OUTSIDE_HOURS: 'This branch is outside its opening hours right now.',
  NO_ACTIVE_COUNTER: 'No counter is active right now.',
  QUEUE_FULL: 'The daily token limit for this service has been reached.',
};

const SERVICE_CTX_SQL = `SELECT s.*, b.name branch_name, b.is_active b_active, b.online_booking_enabled b_online,
  o.name org_name, o.verification_status, o.is_active o_active
  FROM services s JOIN branches b ON b.id = s.branch_id JOIN organisations o ON o.id = s.organisation_id WHERE s.id = ?`;

/** Returns a reason code if booking is NOT currently possible, else null. */
async function bookabilityReason(conn, svc, now) {
  if (!svc || !svc.is_active) return 'SERVICE_UNAVAILABLE';
  if (svc.verification_status !== 'APPROVED' || !svc.o_active) return 'NOT_APPROVED';
  if (!svc.b_active) return 'BRANCH_INACTIVE';
  if (!svc.b_online || !svc.online_booking_enabled) return 'ONLINE_BOOKING_DISABLED';
  const [[h]] = await conn.query('SELECT opens_at, closes_at, is_closed FROM business_hours WHERE branch_id = ? AND day_of_week = ?', [svc.branch_id, now.dow]);
  if (!h || h.is_closed || !h.opens_at || !h.closes_at) return 'CLOSED_TODAY';
  if (now.time < h.opens_at || now.time >= h.closes_at) return 'OUTSIDE_HOURS';
  const [[c]] = await conn.query('SELECT COUNT(*) n FROM counters WHERE branch_id = ? AND is_active = 1', [svc.branch_id]);
  if (!c.n) return 'NO_ACTIVE_COUNTER';
  return null;
}

/** Non-locking availability view used by the public pages. The booking itself re-checks under lock. */
async function availability(serviceId) {
  const now = localNow();
  const [[svc]] = await pool.query(SERVICE_CTX_SQL, [serviceId]);
  if (!svc) throw E.notFound('Service not found');
  let reason = await bookabilityReason(pool, svc, now);
  const [[qc]] = await pool.query('SELECT last_number FROM queue_counters WHERE service_id = ? AND queue_date = ?', [serviceId, now.date]);
  const issued = qc ? qc.last_number : 0;
  if (!reason && issued >= svc.max_tokens_per_day) reason = 'QUEUE_FULL';
  const [[w]] = await pool.query("SELECT COUNT(*) n FROM tokens WHERE service_id = ? AND queue_date = ? AND status = 'WAITING'", [serviceId, now.date]);
  return {
    serviceId, bookable: !reason, reasonCode: reason, reason: reason ? REASONS[reason] : null,
    waiting: w.n, tokensIssuedToday: issued, tokensRemaining: Math.max(0, svc.max_tokens_per_day - issued),
  };
}

const TOKEN_SELECT = `SELECT t.*, s.name service_name, s.avg_service_minutes, s.code_prefix, b.name branch_name, b.area branch_area, b.address branch_address,
  o.name org_name, c.name counter_name, u.name customer_name
  FROM tokens t JOIN services s ON s.id = t.service_id JOIN branches b ON b.id = t.branch_id
  JOIN organisations o ON o.id = t.organisation_id JOIN users u ON u.id = t.customer_id
  LEFT JOIN counters c ON c.id = t.counter_id`;

const mapToken = (t, { staffView = false } = {}) => ({
  id: t.id, code: t.token_code, status: t.status, queueNumber: t.queue_number, queueDate: t.queue_date,
  bookedAt: t.booked_at, calledAt: t.called_at, servingAt: t.serving_at, completedAt: t.completed_at, cancelledAt: t.cancelled_at,
  service: { id: t.service_id, name: t.service_name }, branch: { id: t.branch_id, name: t.branch_name, area: t.branch_area, address: t.branch_address },
  organisation: { id: t.organisation_id, name: t.org_name }, counter: t.counter_id ? { id: t.counter_id, name: t.counter_name } : null,
  ...(staffView ? { customerName: t.customer_name } : {}),
});

/**
 * Queue position + estimated waiting time.
 * Logic: people ahead = WAITING (+ CALLED/SERVING) tokens with a lower number in the same service today.
 * Average service time = mean serving->completed time of today's completed tokens (needs >= 3 samples),
 * otherwise the provider-configured average; if neither exists the estimate is reported as unavailable.
 * estimate = ceil(peopleAhead / activeCounters) * avgMinutes  (a rough guide, not a guarantee).
 */
async function queueInfo(t) {
  if (!ACTIVE.includes(t.status)) return null;
  const [[a]] = await pool.query(
    `SELECT COALESCE(SUM(status='WAITING'),0) waiting_ahead, COALESCE(SUM(status IN ('CALLED','SERVING')),0) in_progress
     FROM tokens WHERE service_id = ? AND queue_date = ? AND queue_number < ? AND status IN ('WAITING','CALLED','SERVING')`,
    [t.service_id, t.queue_date, t.queue_number]);
  const waitingAhead = Number(a.waiting_ahead), inProgress = Number(a.in_progress);
  const info = { position: t.status === 'WAITING' ? waitingAhead + 1 : 0, waitingAhead, estimatedMinutes: null, estimateBasis: null };
  if (t.status !== 'WAITING') return info;
  const [[r]] = await pool.query(
    `SELECT COUNT(*) n, AVG(TIMESTAMPDIFF(SECOND, serving_at, completed_at)) avg_s FROM tokens
     WHERE service_id = ? AND queue_date = ? AND status = 'COMPLETED' AND serving_at IS NOT NULL AND completed_at IS NOT NULL`, [t.service_id, t.queue_date]);
  let avgMin = null;
  if (r.n >= 3 && r.avg_s != null) { avgMin = Number(r.avg_s) / 60; info.estimateBasis = 'recent_completed'; }
  else if (t.avg_service_minutes) { avgMin = t.avg_service_minutes; info.estimateBasis = 'provider_configured'; }
  if (avgMin == null) return info; // estimate unavailable - never invent a value
  const [[c]] = await pool.query('SELECT COUNT(*) n FROM counters WHERE branch_id = ? AND is_active = 1', [t.branch_id]);
  info.estimatedMinutes = Math.ceil((waitingAhead + inProgress) / Math.max(1, c.n)) * Math.max(1, Math.round(avgMin));
  return info;
}

async function broadcast(t, event = 'updated') {
  realtime.emitToBranch(t.branch_id, 'queue:updated', { branchId: t.branch_id, serviceId: t.service_id, tokenId: t.id, status: t.status, event });
  realtime.emitToUser(t.customer_id, 'token:updated', { tokenId: t.id, status: t.status });
  const [others] = await pool.query("SELECT DISTINCT customer_id FROM tokens WHERE service_id = ? AND queue_date = ? AND status IN ('WAITING','CALLED') AND customer_id <> ?", [t.service_id, t.queue_date, t.customer_id]);
  others.forEach((o) => realtime.emitToUser(o.customer_id, 'tokens:refresh', { serviceId: t.service_id }));
}

// ---------------------------------------------------------------------------------------------
async function bookToken(user, serviceId, ip) {
  if (user.role !== 'CUSTOMER') throw E.forbidden('Only customer accounts can book tokens');
  const now = localNow();
  let tokenId;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      tokenId = await withTransaction(async (conn) => {
        const [[svc]] = await conn.query(SERVICE_CTX_SQL, [serviceId]);
        if (!svc) throw E.notFound('Service not found');
        const reason = await bookabilityReason(conn, svc, now);
        if (reason) throw E.unprocessable(REASONS[reason], reason);

        // Atomically take the next queue number. The row lock on queue_counters serialises concurrent
        // bookings for the same service/day; the UNIQUE(service_id, queue_date, queue_number) key is the safety net.
        await conn.query(
          'INSERT INTO queue_counters (service_id, queue_date, last_number) VALUES (?,?,1) ON DUPLICATE KEY UPDATE last_number = last_number + 1',
          [serviceId, now.date]);
        const [[qc]] = await conn.query('SELECT last_number FROM queue_counters WHERE service_id = ? AND queue_date = ?', [serviceId, now.date]);
        if (qc.last_number > svc.max_tokens_per_day) throw E.unprocessable(REASONS.QUEUE_FULL, 'QUEUE_FULL'); // rollback releases the number

        // Checked AFTER taking the lock so two simultaneous requests from one customer cannot both pass.
        // FOR UPDATE = locking read: sees the latest committed rows (a plain SELECT would use this transaction's older snapshot).
        const [[dup]] = await conn.query("SELECT id FROM tokens WHERE customer_id = ? AND service_id = ? AND queue_date = ? AND status IN ('WAITING','CALLED','SERVING') LIMIT 1 FOR UPDATE", [user.id, serviceId, now.date]);
        if (dup) throw E.conflict('You already have an active token for this service today', 'ALREADY_BOOKED');

        const code = `${svc.code_prefix}-${String(qc.last_number).padStart(3, '0')}`;
        const [r] = await conn.query(
          'INSERT INTO tokens (token_code, customer_id, organisation_id, branch_id, service_id, queue_date, queue_number, status) VALUES (?,?,?,?,?,?,?,"WAITING")',
          [code, user.id, svc.organisation_id, svc.branch_id, serviceId, now.date, qc.last_number]);
        await conn.query('INSERT INTO token_events (token_id, from_status, to_status, actor_user_id, note) VALUES (?,NULL,"WAITING",?,?)', [r.insertId, user.id, 'Booked online']);
        await notifications.create(conn, user.id, 'Token booked', `Your token ${code} for ${svc.name} at ${svc.org_name} (${svc.branch_name}) is confirmed.`, r.insertId);
        await audit(conn, { actorId: user.id, orgId: svc.organisation_id, action: 'TOKEN_BOOKED', entityType: 'token', entityId: r.insertId, details: { code }, ip });
        return r.insertId;
      });
      break;
    } catch (e) {
      if ((e.code === 'ER_LOCK_DEADLOCK' || e.errno === 1213) && attempt < 2) continue;
      throw e;
    }
  }
  const [[row]] = await pool.query(`${TOKEN_SELECT} WHERE t.id = ?`, [tokenId]);
  await broadcast(row, 'created');
  realtime.emitToUser(user.id, 'notification:new', { tokenId });
  return { ...mapToken(row), queue: await queueInfo(row) };
}

async function loadTokenForUser(user, tokenId) {
  const [[t]] = await pool.query(`${TOKEN_SELECT} WHERE t.id = ?`, [tokenId]);
  if (!t) throw E.notFound('Token not found');
  if (user.role === 'CUSTOMER') {
    if (t.customer_id !== user.id) throw E.notFound('Token not found'); // never reveal other customers' bookings
    return { t, staffView: false };
  }
  await authorizeBranch(user, t.branch_id, STAFF_ROLES, { allowSuper: true });
  return { t, staffView: true };
}

async function getToken(user, tokenId) {
  const { t, staffView } = await loadTokenForUser(user, tokenId);
  const [events] = await pool.query(
    `SELECT e.id, e.from_status, e.to_status, e.note, e.created_at, u.name actor_name FROM token_events e
     LEFT JOIN users u ON u.id = e.actor_user_id WHERE e.token_id = ? ORDER BY e.id`, [tokenId]);
  return { ...mapToken(t, { staffView }), queue: await queueInfo(t), events };
}

async function listMine(user, scope) {
  const where = scope === 'history' ? "t.status NOT IN ('WAITING','CALLED','SERVING')" : "t.status IN ('WAITING','CALLED','SERVING')";
  const [rows] = await pool.query(`${TOKEN_SELECT} WHERE t.customer_id = ? AND ${where} ORDER BY t.booked_at DESC LIMIT 100`, [user.id]);
  return Promise.all(rows.map(async (t) => ({ ...mapToken(t), queue: await queueInfo(t) })));
}

/** Shared transition executor (locks the token row, validates, updates, records event). */
async function applyTransition(user, tokenId, to, note, ip, { counterId } = {}) {
  const [[pre]] = await pool.query('SELECT id, customer_id, branch_id FROM tokens WHERE id = ?', [tokenId]);
  if (!pre) throw E.notFound('Token not found');
  const isCustomer = user.role === 'CUSTOMER';
  if (isCustomer) {
    if (pre.customer_id !== user.id) throw E.notFound('Token not found');
    if (to !== 'CANCELLED') throw E.forbidden('Customers can only cancel their own waiting token');
  } else {
    const { member } = await authorizeBranch(user, pre.branch_id, STAFF_ROLES);
    if (!member) throw E.forbidden();
  }
  const { from, org } = await withTransaction(async (conn) => {
    const [[t]] = await conn.query('SELECT * FROM tokens WHERE id = ? FOR UPDATE', [tokenId]);
    if (!TRANSITIONS[t.status].includes(to)) throw E.conflict(`Cannot change a ${t.status} token to ${to}`, 'INVALID_TRANSITION');
    if (isCustomer && t.status !== 'WAITING') throw E.conflict('A token can only be cancelled by the customer while it is still waiting', 'CANCEL_NOT_ALLOWED');
    const col = { CALLED: 'called_at', SERVING: 'serving_at', COMPLETED: 'completed_at', CANCELLED: 'cancelled_at' }[to];
    await conn.query(`UPDATE tokens SET status = ?, ${col ? `${col} = NOW(),` : ''} counter_id = COALESCE(?, counter_id) WHERE id = ?`, [to, counterId || null, tokenId]);
    await conn.query('INSERT INTO token_events (token_id, from_status, to_status, actor_user_id, counter_id, note) VALUES (?,?,?,?,?,?)', [tokenId, t.status, to, user.id, counterId || t.counter_id, note || null]);
    await audit(conn, { actorId: user.id, orgId: t.organisation_id, action: `TOKEN_${to}`, entityType: 'token', entityId: tokenId, details: { from: t.status }, ip });
    if (!isCustomer) {
      const msg = { CALLED: `Your token ${t.token_code} is being called. Please go to the counter.`, NO_SHOW: `Your token ${t.token_code} was marked as no-show.`, CANCELLED: `Your token ${t.token_code} was cancelled by the branch.`, COMPLETED: `Your token ${t.token_code} is completed. Thank you!` }[to];
      if (msg) await notifications.create(conn, t.customer_id, `Token ${to.replace('_', ' ').toLowerCase()}`, msg, tokenId);
    }
    return { from: t.status, org: t.organisation_id };
  });
  const [[row]] = await pool.query(`${TOKEN_SELECT} WHERE t.id = ?`, [tokenId]);
  await broadcast(row);
  if (!isCustomer) realtime.emitToUser(row.customer_id, 'notification:new', { tokenId });
  return { ...mapToken(row, { staffView: !isCustomer }), previousStatus: from, queue: await queueInfo(row), organisationId: org };
}

const transition = (user, tokenId, to, note, ip) => applyTransition(user, tokenId, to, note, ip);
const cancel = (user, tokenId, ip) => applyTransition(user, tokenId, 'CANCELLED', user.role === 'CUSTOMER' ? 'Cancelled by customer' : 'Cancelled by staff', ip);

/** Staff: call the next eligible WAITING token (FIFO by booking time) onto a counter. */
async function callNext(user, branchId, { counterId, serviceId }, ip) {
  const { member } = await authorizeBranch(user, branchId, STAFF_ROLES);
  if (!member) throw E.forbidden();
  const now = localNow();
  const tokenId = await withTransaction(async (conn) => {
    const [[ctr]] = await conn.query('SELECT * FROM counters WHERE id = ? AND branch_id = ?', [counterId, branchId]);
    if (!ctr) throw E.badRequest('Counter does not belong to this branch', 'BAD_COUNTER');
    if (!ctr.is_active) throw E.unprocessable('This counter is not active', 'COUNTER_INACTIVE');
    const [[busy]] = await conn.query("SELECT id, token_code FROM tokens WHERE counter_id = ? AND queue_date = ? AND status IN ('CALLED','SERVING') LIMIT 1", [counterId, now.date]);
    if (busy) throw E.conflict(`Finish token ${busy.token_code} before calling the next one`, 'COUNTER_BUSY');
    // SKIP LOCKED: two staff pressing "Call next" at the same moment receive different tokens.
    // ORDER BY id (= booking order) follows the (branch_id, queue_date, status) index so only the first match is locked.
    const [[next]] = await conn.query(
      `SELECT * FROM tokens WHERE branch_id = ? AND queue_date = ? AND status = 'WAITING' ${serviceId ? 'AND service_id = ?' : ''}
       ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED`, serviceId ? [branchId, now.date, serviceId] : [branchId, now.date]);
    if (!next) throw E.notFound('No waiting tokens in the queue');
    await conn.query("UPDATE tokens SET status = 'CALLED', called_at = NOW(), counter_id = ? WHERE id = ?", [counterId, next.id]);
    await conn.query('INSERT INTO token_events (token_id, from_status, to_status, actor_user_id, counter_id, note) VALUES (?,"WAITING","CALLED",?,?,?)', [next.id, user.id, counterId, `Called to ${ctr.name}`]);
    await notifications.create(conn, next.customer_id, 'Your token is called', `Token ${next.token_code} - please go to ${ctr.name}.`, next.id);
    await audit(conn, { actorId: user.id, orgId: next.organisation_id, action: 'TOKEN_CALLED', entityType: 'token', entityId: next.id, details: { counterId }, ip });
    return next.id;
  });
  const [[row]] = await pool.query(`${TOKEN_SELECT} WHERE t.id = ?`, [tokenId]);
  await broadcast(row, 'called');
  realtime.emitToUser(row.customer_id, 'notification:new', { tokenId });
  return mapToken(row, { staffView: true });
}

async function getBranchQueue(user, branchId) {
  const { branch } = await authorizeBranch(user, branchId, STAFF_ROLES, { allowSuper: true });
  const now = localNow();
  const [tokens] = await pool.query(`${TOKEN_SELECT} WHERE t.branch_id = ? AND t.queue_date = ? ORDER BY t.booked_at, t.id`, [branchId, now.date]);
  const [services] = await pool.query('SELECT id, name, is_active FROM services WHERE branch_id = ? ORDER BY name', [branchId]);
  const [counters] = await pool.query('SELECT id, name, is_active FROM counters WHERE branch_id = ? ORDER BY name', [branchId]);
  const stats = (sid) => {
    const ts = tokens.filter((t) => t.service_id === sid);
    const c = (s) => ts.filter((t) => t.status === s).length;
    return { waiting: c('WAITING'), called: c('CALLED'), serving: c('SERVING'), completed: c('COMPLETED'), cancelled: c('CANCELLED'), noShow: c('NO_SHOW'), issued: ts.length };
  };
  return {
    branch: { id: branch.id, name: branch.name }, date: now.date,
    services: services.map((s) => ({ id: s.id, name: s.name, isActive: !!s.is_active, ...stats(s.id) })),
    counters: counters.map((c) => {
      const cur = tokens.find((t) => t.counter_id === c.id && ['CALLED', 'SERVING'].includes(t.status));
      return { id: c.id, name: c.name, isActive: !!c.is_active, current: cur ? mapToken(cur, { staffView: true }) : null };
    }),
    waiting: tokens.filter((t) => t.status === 'WAITING').map((t) => mapToken(t, { staffView: true })),
    inProgress: tokens.filter((t) => ['CALLED', 'SERVING'].includes(t.status)).map((t) => mapToken(t, { staffView: true })),
    finished: tokens.filter((t) => ['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(t.status)).slice(-15).reverse().map((t) => mapToken(t, { staffView: true })),
  };
}

module.exports = { TRANSITIONS, ACTIVE, REASONS, availability, bookabilityReason, bookToken, getToken, listMine, transition, cancel, callNext, getBranchQueue, queueInfo, mapToken };
