const mysql = require('mysql2/promise');
const env = require('./env');

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  connectionLimit: env.db.connectionLimit,
  waitForConnections: true,
  timezone: 'Z',                // timestamps are stored/returned in UTC
  dateStrings: ['DATE'],        // DATE columns stay 'YYYY-MM-DD'
  decimalNumbers: true,
  namedPlaceholders: false,
  allowPublicKeyRetrieval: ['127.0.0.1', 'localhost'].includes(env.db.host),
});
pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));

/** Run fn inside a transaction; commits on success, rolls back on any error. */
async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    try { await conn.rollback(); } catch (_) { /* ignore */ }
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, withTransaction };
