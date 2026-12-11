const { pool } = require('../config/db');
const { E } = require('../utils/AppError');

/**
 * Organisation-level authorisation. A user may act on an organisation only through an
 * organisation_members row with one of the allowed member roles.
 * SUPER_ADMIN is allowed only when allowSuper is true (read-only/admin endpoints).
 */
async function authorizeOrg(user, orgId, roles, { allowSuper = false, conn = pool } = {}) {
  const [[org]] = await conn.query('SELECT * FROM organisations WHERE id = ?', [orgId]);
  if (!org) throw E.notFound('Business not found');
  if (user.role === 'SUPER_ADMIN') {
    if (allowSuper) return { org, member: null };
    throw E.forbidden();
  }
  const [[member]] = await conn.query('SELECT * FROM organisation_members WHERE organisation_id = ? AND user_id = ?', [orgId, user.id]);
  if (!member || !roles.includes(member.member_role)) throw E.forbidden('You do not have access to this business');
  return { org, member };
}

/** Branch-level authorisation: also confines COUNTER_STAFF to their assigned branch. */
async function authorizeBranch(user, branchId, roles, opts = {}) {
  const conn = opts.conn || pool;
  const [[branch]] = await conn.query('SELECT * FROM branches WHERE id = ?', [branchId]);
  if (!branch) throw E.notFound('Branch not found');
  const { org, member } = await authorizeOrg(user, branch.organisation_id, roles, opts);
  if (member && member.member_role === 'COUNTER_STAFF' && member.branch_id !== branch.id) {
    throw E.forbidden('You are not assigned to this branch');
  }
  return { branch, org, member };
}

const requireApproved = (org) => {
  if (org.verification_status !== 'APPROVED') throw E.unprocessable('This action is available after the business is approved by the platform admin', 'NOT_APPROVED');
};

module.exports = { authorizeOrg, authorizeBranch, requireApproved };
