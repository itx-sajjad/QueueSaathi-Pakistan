const { pool, withTransaction } = require('../config/db');
const { E } = require('../utils/AppError');
const { audit } = require('./auditService');
const notifications = require('./notificationService');

async function listOrganisations({ status, q, page = 1, limit = 20 }) {
  const w = []; const p = [];
  if (status) { w.push('o.verification_status = ?'); p.push(status); }
  if (q) { w.push('(o.name LIKE ? OR u.email LIKE ?)'); p.push(`%${q}%`, `%${q}%`); }
  const [rows] = await pool.query(
    `SELECT o.id, o.name, o.description, o.is_government, o.is_demo, o.verification_status, o.rejection_reason, o.created_at, o.is_active,
            c.name category_name, u.name owner_name, u.email owner_email,
            (SELECT COUNT(*) FROM branches b WHERE b.organisation_id = o.id) branch_count,
            (SELECT COUNT(*) FROM service_documents d WHERE d.organisation_id = o.id) document_count, COUNT(*) OVER() total_rows
     FROM organisations o JOIN categories c ON c.id = o.category_id JOIN users u ON u.id = o.owner_id
     ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY FIELD(o.verification_status,'PENDING','REJECTED','APPROVED'), o.created_at DESC LIMIT ? OFFSET ?`,
    [...p, limit, (page - 1) * limit]);
  return { items: rows.map((r) => ({ ...r, total_rows: undefined, is_government: !!r.is_government, is_demo: !!r.is_demo, is_active: !!r.is_active })), total: rows[0] ? Number(rows[0].total_rows) : 0, page, limit };
}

async function organisationDetail(id) {
  const [[o]] = await pool.query(
    `SELECT o.*, c.name category_name, u.name owner_name, u.email owner_email, u.phone owner_phone FROM organisations o
     JOIN categories c ON c.id = o.category_id JOIN users u ON u.id = o.owner_id WHERE o.id = ?`, [id]);
  if (!o) throw E.notFound('Business not found');
  const [docs] = await pool.query('SELECT id, doc_type, title, reference, created_at FROM service_documents WHERE organisation_id = ?', [id]);
  const [branches] = await pool.query('SELECT id, name, city, area, address FROM branches WHERE organisation_id = ?', [id]);
  return { ...o, documents: docs, branches };
}

async function reviewOrganisation(admin, id, { decision, reason }, ip) {
  await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT * FROM organisations WHERE id = ? FOR UPDATE', [id]);
    if (!o) throw E.notFound('Business not found');
    const status = decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    await conn.query('UPDATE organisations SET verification_status = ?, rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW() WHERE id = ?', [status, status === 'REJECTED' ? reason : null, admin.id, id]);
    await audit(conn, { actorId: admin.id, orgId: id, action: `ORG_${status}`, entityType: 'organisation', entityId: id, details: { reason: reason || null, previous: o.verification_status }, ip });
    await notifications.create(conn, o.owner_id, status === 'APPROVED' ? 'Business approved' : 'Business needs changes',
      status === 'APPROVED' ? `${o.name} has been approved and can now publish branches and services.` : `${o.name} was not approved: ${reason}`);
  });
  return organisationDetail(id);
}

async function setOrganisationActive(admin, id, isActive, ip) {
  const [r] = await pool.query('UPDATE organisations SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
  if (!r.affectedRows) throw E.notFound('Business not found');
  await audit(null, { actorId: admin.id, orgId: id, action: isActive ? 'ORG_ACTIVATED' : 'ORG_DEACTIVATED', entityType: 'organisation', entityId: id, ip });
}

async function listUsers({ role, q, page = 1, limit = 25 }) {
  const w = []; const p = [];
  if (role) { w.push('role = ?'); p.push(role); }
  if (q) { w.push('(name LIKE ? OR email LIKE ?)'); p.push(`%${q}%`, `%${q}%`); }
  const [rows] = await pool.query(`SELECT id, name, email, phone, role, status, created_at, COUNT(*) OVER() total_rows FROM users ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ? OFFSET ?`, [...p, limit, (page - 1) * limit]);
  return { items: rows.map(({ total_rows, ...u }) => u), total: rows[0] ? Number(rows[0].total_rows) : 0, page, limit };
}

async function setUserStatus(admin, id, status, ip) {
  if (id === admin.id) throw E.badRequest('You cannot change your own status', 'SELF_ACTION');
  const [[u]] = await pool.query('SELECT id, role FROM users WHERE id = ?', [id]);
  if (!u) throw E.notFound('User not found');
  if (u.role === 'SUPER_ADMIN') throw E.forbidden('Platform admins cannot be suspended here');
  await pool.query('UPDATE users SET status = ? WHERE id = ?', [status, id]);
  await audit(null, { actorId: admin.id, action: status === 'SUSPENDED' ? 'USER_SUSPENDED' : 'USER_REACTIVATED', entityType: 'user', entityId: id, ip });
}

async function auditLogs({ action, orgId, page = 1, limit = 50 }) {
  const w = []; const p = [];
  if (action) { w.push('a.action = ?'); p.push(action); }
  if (orgId) { w.push('a.organisation_id = ?'); p.push(orgId); }
  const [rows] = await pool.query(
    `SELECT a.id, a.action, a.entity_type, a.entity_id, a.organisation_id, a.details, a.ip_address, a.created_at, u.name actor_name, u.role actor_role
     FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ${w.length ? `WHERE ${w.join(' AND ')}` : ''} ORDER BY a.id DESC LIMIT ? OFFSET ?`, [...p, limit, (page - 1) * limit]);
  return { items: rows, page, limit };
}

async function createReport(user, { organisationId, reason }) {
  const [[o]] = await pool.query('SELECT id FROM organisations WHERE id = ? AND verification_status = "APPROVED"', [organisationId]);
  if (!o) throw E.notFound('Business not found');
  const [r] = await pool.query('INSERT INTO listing_reports (organisation_id, reporter_id, reason) VALUES (?,?,?)', [organisationId, user.id, reason]);
  await audit(null, { actorId: user.id, orgId: organisationId, action: 'LISTING_REPORTED', entityType: 'listing_report', entityId: r.insertId });
  return { id: r.insertId };
}
async function listReports(status) {
  const [rows] = await pool.query(
    `SELECT r.*, o.name organisation_name, u.name reporter_name FROM listing_reports r JOIN organisations o ON o.id = r.organisation_id JOIN users u ON u.id = r.reporter_id
     ${status ? 'WHERE r.status = ?' : ''} ORDER BY FIELD(r.status,'OPEN','RESOLVED','DISMISSED'), r.created_at DESC LIMIT 100`, status ? [status] : []);
  return rows;
}
async function resolveReport(admin, id, { status, note }, ip) {
  const [r] = await pool.query('UPDATE listing_reports SET status = ?, resolved_by = ?, resolution_note = ? WHERE id = ? AND status = "OPEN"', [status, admin.id, note || null, id]);
  if (!r.affectedRows) throw E.notFound('Open report not found');
  await audit(null, { actorId: admin.id, action: `REPORT_${status}`, entityType: 'listing_report', entityId: id, ip });
}
module.exports = { listOrganisations, organisationDetail, reviewOrganisation, setOrganisationActive, listUsers, setUserStatus, auditLogs, createReport, listReports, resolveReport };
