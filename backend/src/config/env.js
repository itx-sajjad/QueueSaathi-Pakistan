const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });

const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

if (isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || /change-me|dev-only/i.test(process.env.JWT_SECRET))) {
  throw new Error('JWT_SECRET must be set to a strong random value (32+ chars) in production.');
}

module.exports = {
  isProd,
  isTest,
  port: Number(process.env.PORT || 5000),
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  timezone: process.env.APP_TIMEZONE || 'Asia/Karachi',
  jwt: {
    secret: process.env.JWT_SECRET || 'dev-only-secret-change-me-0123456789abcdef',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  },
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'queuesaathi',
    connectionLimit: Number(process.env.DB_POOL_SIZE || 20),
  },
  // Rate limits (generous in tests so suites do not trip them)
  rate: {
    authMax: Number(process.env.RATE_AUTH_MAX || (isTest ? 10000 : 20)),
    bookingMax: Number(process.env.RATE_BOOKING_MAX || (isTest ? 10000 : 30)),
    apiMax: Number(process.env.RATE_API_MAX || (isTest ? 100000 : 600)),
  },
  bcryptRounds: isTest ? 4 : 10,
  exposeRecoveryToken: !isProd, // dev/test only: no email service in this version
};
