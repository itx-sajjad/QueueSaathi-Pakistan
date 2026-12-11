const http = require('http');
const env = require('./config/env');
const app = require('./app');
const { init } = require('./sockets');
const { pool } = require('./config/db');
const logger = require('./utils/logger');

const server = http.createServer(app);
init(server);

pool.query('SELECT VERSION() v').then(([[r]]) => {
  logger.info(`MySQL connected (version ${r.v})`);
  server.listen(env.port, () => logger.info(`QueueSaathi API running on http://localhost:${env.port}  (CORS: ${env.clientOrigins.join(', ')})`));
}).catch((e) => { logger.error('Cannot connect to MySQL:', e.message, '- check DB_* values in .env'); process.exit(1); });

const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
process.on('SIGINT', shutdown); process.on('SIGTERM', shutdown);
