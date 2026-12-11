const bcrypt = require('bcryptjs');
const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const { E } = require('../utils/AppError');
const { authorizeOrg, authorizeBranch } = require('./accessService');
const { audit } = require('./auditService');

const mapOrg = (o) => ({
  id: o.id, name: o.name, description: o.description, phone: o.phone, email: o.email, website: o.website,
  categoryId: o.category_id, categoryName: o.category_name, isGovernment: !!o.is_government, isDemo: !!o.is_demo,
  verificationStatus: o.verification_status, rejectionReason: o.rejection_reason, reviewedAt: o.reviewed_at,
  isActive: !!o.is_active, createdAt: o.created_at, memberRole: o.member_role,
});

async function createOrganisation(user, b, ip) {
  if (user.role !== 'BUSINESS_OWNER') throw E.forbidden('Only business owner accounts can register a business');
  const [[cat]] = await pool.query('SELECT id FROM categories WHERE id = ?', [b.categoryId]);
  if (!cat) throw E.badRequest('Unknown category', 'BAD_CATEGORY');
  const id = await withTransaction(async (conn) => {
    const [r] = await conn.query(
      'INSERT INTO organisations (owner_id, category_id, name, description, phone, email, website, is_government) VALUES (?,?,?,?,?,?,?,?)',
      [user.id, b.categoryId, b.name, b.description || null, b.phone || null, b.email || null, b.website || null, b.isGovernment ? 1 : 0]);
    await conn.query('INSERT INTO organisation_members (organisation_id, user_id, member_role) VALUES (?,?,"OWNER")', [r.insertId, user.id]);
    await audit(conn, { actorId: user.id, orgId: r.insertId, action: 'ORG_SUBMITTED', entityType: 'organisation', entityId: r.insertId, ip });
    return r.insertId;
  });
  return getOrganisation(user, id);
}

async function listMine(user) {
  const [rows] = await pool.query(
    `SELECT o.*, c.name category_name, m.member_role, m.branch_id member_branch_id, m.counter_id member_counter_id
     FROM organisation_members m JOIN organisations o ON o.id = m.organisation_id JOIN categories c ON c.id = o.category_id
     WHERE m.user_id = ? ORDER BY o.created_at DESC`, [user.id]);
  return rows.map((r) => ({ ...mapOrg(r), memberBranchId: r.member_branch_id, memberCounterId: r.member_counter_id }));
}

async function getOrganisation(user, orgId) {
  const { org, member } = await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN', 'COUNTER_STAFF'], { allowSuper: true });
  const [[cat]] = await pool.query('SELECT name FROM categories WHERE id = ?', [org.category_id]);
  return mapOrg({ ...org, category_name: cat.name, member_role: member ? member.member_role : 'SUPER_ADMIN' });
}

/**
 * Owners may freely edit contact/description fields. Changing identity fields (name, category,
 * government flag) of an APPROVED business sends it back to PENDING for re-verification.
 * Editing a REJECTED business re-submits it for review.
 */
async function updateOrganisation(user, orgId, b, ip) {
  const { org } = await authorizeOrg(user, orgId, ['OWNER']);
  const identityChanged = org.name !== b.name || org.category_id !== b.categoryId || !!org.is_government !== !!b.isGovernment;
  let status = org.verification_status;
  if (status === 'REJECTED' || (status === 'APPROVED' && identityChanged)) status = 'PENDING';
  await pool.query(
    `UPDATE organisations SET name=?, category_id=?, description=?, phone=?, email=?, website=?, is_government=?,
       verification_status=?, rejection_reason = IF(?='PENDING', NULL, rejection_reason) WHERE id=?`,
    [b.name, b.categoryId, b.description || null, b.phone || null, b.email || null, b.website || null, b.isGovernment ? 1 : 0, status, status, orgId]);
  await audit(null, { actorId: user.id, orgId, action: status !== org.verification_status ? 'ORG_RESUBMITTED' : 'ORG_UPDATED', entityType: 'organisation', entityId: orgId, ip });
  return getOrganisation(user, orgId);
}

async function addDocument(user, orgId, d, ip) {
  await authorizeOrg(user, orgId, ['OWNER']);
  const [r] = await pool.query('INSERT INTO service_documents (organisation_id, doc_type, title, reference) VALUES (?,?,?,?)', [orgId, d.docType, d.title, d.reference || null]);
  await audit(null, { actorId: user.id, orgId, action: 'ORG_DOCUMENT_ADDED', entityType: 'organisation', entityId: orgId, ip });
  return { id: r.insertId, ...d };
}
async function listDocuments(user, orgId) {
  await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN'], { allowSuper: true });
  const [rows] = await pool.query('SELECT id, doc_type, title, reference, created_at FROM service_documents WHERE organisation_id = ? ORDER BY id DESC', [orgId]);
  return rows;
}

// ---- staff & members -------------------------------------------------------------------------
async function listMembers(user, orgId) {
  await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN'], { allowSuper: true });
  const [rows] = await pool.query(
    `SELECT m.id, m.member_role, m.branch_id, m.counter_id, u.id user_id, u.name, u.email, u.phone, u.status,
            b.name branch_name, c.name counter_name
     FROM organisation_members m JOIN users u ON u.id = m.user_id
     LEFT JOIN branches b ON b.id = m.branch_id LEFT JOIN counters c ON c.id = m.counter_id
     WHERE m.organisation_id = ? ORDER BY FIELD(m.member_role,'OWNER','ORG_ADMIN','COUNTER_STAFF'), u.name`, [orgId]);
  return rows;
}

async function checkBranchCounter(conn, orgId, branchId, counterId) {
  if (branchId) {
    const [[b]] = await conn.query('SELECT id FROM branches WHERE id = ? AND organisation_id = ?', [branchId, orgId]);
    if (!b) throw E.badRequest('Branch does not belong to this business', 'BAD_BRANCH');
  }
  if (counterId) {
    const [[c]] = await conn.query('SELECT c.id FROM counters c JOIN branches b ON b.id = c.branch_id WHERE c.id = ? AND b.organisation_id = ? AND c.branch_id = ?', [counterId, orgId, branchId || 0]);
    if (!c) throw E.badRequest('Counter does not belong to the selected branch', 'BAD_COUNTER');
  }
}

async function addMember(user, orgId, b, ip) {
  const { member } = await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN']);
  // Only owners may create organisation admins; org admins may create counter staff.
  if (b.memberRole === 'ORG_ADMIN' && member.member_role !== 'OWNER') throw E.forbidden('Only the business owner can add organisation admins');
  if (b.memberRole === 'COUNTER_STAFF' && !b.branchId) throw E.badRequest('Counter staff must be assigned to a branch', 'BRANCH_REQUIRED');
  const [[exists]] = await pool.query('SELECT id FROM users WHERE email = ?', [b.email]);
  if (exists) throw E.conflict('An account with this email already exists. Ask them to use a different email.', 'EMAIL_TAKEN');
  const hash = await bcrypt.hash(b.password, env.bcryptRounds);
  return withTransaction(async (conn) => {
    await checkBranchCounter(conn, orgId, b.branchId, b.counterId);
    const [u] = await conn.query('INSERT INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,?)', [b.name, b.email, b.phone || null, hash, b.memberRole]);
    const [m] = await conn.query('INSERT INTO organisation_members (organisation_id,user_id,member_role,branch_id,counter_id) VALUES (?,?,?,?,?)',
      [orgId, u.insertId, b.memberRole, b.memberRole === 'COUNTER_STAFF' ? b.branchId : null, b.memberRole === 'COUNTER_STAFF' ? (b.counterId || null) : null]);
    await audit(conn, { actorId: user.id, orgId, action: 'MEMBER_ADDED', entityType: 'user', entityId: u.insertId, details: { memberRole: b.memberRole }, ip });
    return { id: m.insertId, userId: u.insertId, name: b.name, email: b.email, memberRole: b.memberRole };
  });
}

async function updateMember(user, orgId, memberId, b, ip) {
  await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN']);
  const [[m]] = await pool.query('SELECT * FROM organisation_members WHERE id = ? AND organisation_id = ?', [memberId, orgId]);
  if (!m) throw E.notFound('Member not found');
  if (m.member_role !== 'COUNTER_STAFF') throw E.forbidden('Only counter staff assignments can be changed here');
  const branchId = b.branchId === undefined ? m.branch_id : b.branchId;
  const counterId = b.counterId === undefined ? m.counter_id : b.counterId;
  if (!branchId) throw E.badRequest('Counter staff must stay assigned to a branch', 'BRANCH_REQUIRED');
  await checkBranchCounter(pool, orgId, branchId, counterId);
  await pool.query('UPDATE organisation_members SET branch_id = ?, counter_id = ? WHERE id = ?', [branchId, counterId || null, memberId]);
  await audit(null, { actorId: user.id, orgId, action: 'MEMBER_UPDATED', entityType: 'user', entityId: m.user_id, details: { branchId, counterId }, ip });
}

async function removeMember(user, orgId, memberId, ip) {
  const { member } = await authorizeOrg(user, orgId, ['OWNER', 'ORG_ADMIN']);
  const [[m]] = await pool.query('SELECT * FROM organisation_members WHERE id = ? AND organisation_id = ?', [memberId, orgId]);
  if (!m) throw E.notFound('Member not found');
  if (m.member_role === 'OWNER') throw E.forbidden('The business owner cannot be removed');
  if (m.member_role === 'ORG_ADMIN' && member.member_role !== 'OWNER') throw E.forbidden('Only the owner can remove an organisation admin');
  await pool.query('DELETE FROM organisation_members WHERE id = ?', [memberId]);
  await pool.query("UPDATE users SET status = 'SUSPENDED' WHERE id = ? AND role IN ('COUNTER_STAFF','ORG_ADMIN')", [m.user_id]);
  await audit(null, { actorId: user.id, orgId, action: 'MEMBER_REMOVED', entityType: 'user', entityId: m.user_id, ip });
}

module.exports = { createOrganisation, listMine, getOrganisation, updateOrganisation, addDocument, listDocuments, listMembers, addMember, updateMember, removeMember, mapOrg, authorizeBranch };
