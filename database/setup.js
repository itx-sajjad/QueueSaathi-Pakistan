// Applies schema.sql (+ optional seed.sql) using the mysql2 driver - no mysql CLI needed.
// Usage (from backend/):  npm run db:setup          -> schema + seed
//                         node ../database/setup.js --no-seed
const fs = require('fs');
const path = require('path');
const mysql = require('../backend/node_modules/mysql2/promise');
require('../backend/node_modules/dotenv').config({ path: path.resolve(__dirname, '../.env') });

async function setup({ database = process.env.DB_NAME || 'queuesaathi', seed = true } = {}) {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
    // Local MySQL 8 uses caching_sha2_password; allow key retrieval for localhost only.
    allowPublicKeyRetrieval: ['127.0.0.1', 'localhost'].includes(process.env.DB_HOST || '127.0.0.1'),
  });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${database}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  if (seed) await conn.query(fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8'));
  await conn.end();
  return database;
}
module.exports = { setup };
if (require.main === module) {
  setup({ seed: !process.argv.includes('--no-seed') })
    .then((db) => console.log(`Database "${db}" is ready.`))
    .catch((e) => { console.error('DB setup failed:', e.message); process.exit(1); });
}
