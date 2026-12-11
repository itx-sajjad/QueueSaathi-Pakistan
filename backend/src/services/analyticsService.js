const { pool } = require('../config/db');
const { authorizeOrg } = require('./accessService');
const { localNow, tzOffsetMinutes } = require('../utils/time');

const round1 = (n) => (n == null ? null : Math.round(Number(n) * 10) / 10);

async function organisationAnalytics(user, orgId, { branchId } = {}) {
  const { member } = await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN'], { allowSuper: true });
  const now = localNow();
  const off = tzOffsetMinutes();
  const bf = branchId ? ' AND branch_id = ?' : '';
  const base = [orgId, ...(branchId ? [branchId] : [])];

  const [today] = await pool.query(`SELECT status, COUNT(*) n FROM tokens WHERE organisation_id = ? AND queue_date = ?${bf} GROUP BY status`, [orgId, now.date, ...(branchId ? [branchId] : [])]);
  const byStatus = Object.fromEntries(['WAITING', 'CALLED', 'SERVING', 'COMPLETED', 'CANCELLED', 'NO_SHOW'].map((s) => [s, 0]));
  today.forEach((r) => { byStatus[r.status] = r.n; });

  const [[times]] = await pool.query(
    `SELECT AVG(TIMESTAMPDIFF(SECOND, booked_at, called_at))/60 avg_wait, AVG(TIMESTAMPDIFF(SECOND, serving_at, completed_at))/60 avg_service
     FROM tokens WHERE organisation_id = ? AND queue_date >= DATE_SUB(?, INTERVAL 6 DAY)${bf}`, [orgId, now.date, ...(branchId ? [branchId] : [])]);

  const [daily] = await pool.query(
    `SELECT queue_date d, COUNT(*) total, SUM(status='COMPLETED') completed FROM tokens
     WHERE organisation_id = ? AND queue_date >= DATE_SUB(?, INTERVAL 6 DAY)${bf} GROUP BY queue_date ORDER BY queue_date`, [orgId, now.date, ...(branchId ? [branchId] : [])]);

  const [busy] = await pool.query(
    `SELECT HOUR(DATE_ADD(booked_at, INTERVAL ? MINUTE)) h, COUNT(*) n FROM tokens
     WHERE organisation_id = ? AND queue_date >= DATE_SUB(?, INTERVAL 6 DAY)${bf} GROUP BY h ORDER BY h`, [off, ...base.slice(0, 1), now.date, ...(branchId ? [branchId] : [])]);

  const [bySvc] = await pool.query(
    `SELECT s.name service, COUNT(t.id) total, SUM(t.status='COMPLETED') completed FROM tokens t JOIN services s ON s.id = t.service_id
     WHERE t.organisation_id = ? AND t.queue_date >= DATE_SUB(?, INTERVAL 6 DAY)${bf ? ' AND t.branch_id = ?' : ''} GROUP BY s.id, s.name ORDER BY total DESC`, [orgId, now.date, ...(branchId ? [branchId] : [])]);

  return {
    organisationId: orgId, scope: member ? member.member_role : 'SUPER_ADMIN', date: now.date,
    todayByStatus: byStatus, todayTotal: Object.values(byStatus).reduce((a, b) => a + b, 0),
    avgWaitMinutes7d: round1(times.avg_wait), avgServiceMinutes7d: round1(times.avg_service),
    daily: daily.map((d) => ({ date: d.d, total: d.total, completed: Number(d.completed) })),
    busyHours: busy.map((b) => ({ hour: b.h, tokens: b.n })),
    byService: bySvc.map((s) => ({ service: s.service, total: s.total, completed: Number(s.completed) })),
    note: 'Averages are calculated from recorded token timestamps over the last 7 days; null means there is not enough data.',
  };
}

async function platformAnalytics() {
  const now = localNow();
  const [users] = await pool.query('SELECT role, COUNT(*) n FROM users GROUP BY role');
  const [orgs] = await pool.query('SELECT verification_status s, COUNT(*) n FROM organisations GROUP BY verification_status');
  const [[t]] = await pool.query('SELECT COUNT(*) n FROM tokens WHERE queue_date = ?', [now.date]);
  const [daily] = await pool.query('SELECT queue_date d, COUNT(*) n FROM tokens WHERE queue_date >= DATE_SUB(?, INTERVAL 6 DAY) GROUP BY queue_date ORDER BY queue_date', [now.date]);
  const [[r]] = await pool.query("SELECT COUNT(*) n FROM listing_reports WHERE status = 'OPEN'");
  const [top] = await pool.query(
    `SELECT o.id, o.name, COUNT(t.id) tokens FROM organisations o LEFT JOIN tokens t ON t.organisation_id = o.id AND t.queue_date >= DATE_SUB(?, INTERVAL 6 DAY)
     WHERE o.verification_status = 'APPROVED' GROUP BY o.id, o.name ORDER BY tokens DESC LIMIT 5`, [now.date]);
  return {
    usersByRole: Object.fromEntries(users.map((u) => [u.role, u.n])),
    organisationsByStatus: Object.fromEntries(orgs.map((o) => [o.s, o.n])),
    tokensToday: t.n, tokensDaily: daily.map((d) => ({ date: d.d, tokens: d.n })), openReports: r.n,
    topBusinesses: top.map((x) => ({ id: x.id, name: x.name, tokens: x.tokens })),
  };
}
module.exports = { organisationAnalytics, platformAnalytics };
