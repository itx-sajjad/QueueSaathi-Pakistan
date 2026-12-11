const { pool } = require('../config/db');
const logger = require('../utils/logger');

/** Records an important action. Never throws - auditing must not break the request. */
async function audit(conn, { actorId = null, orgId = null, action, entityType, entityId = null, details = null, ip = null }) {
  try {
    await (conn || pool).query(
      'INSERT INTO audit_logs (actor_user_id, organisation_id, action, entity_type, entity_id, details, ip_address) VALUES (?,?,?,?,?,?,?)',
      [actorId, orgId, action, entityType, entityId, details ? JSON.stringify(details) : null, ip],
    );
  } catch (e) { logger.error('audit failed', e.message); }
}
module.exports = { audit };
