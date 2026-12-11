const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { pool } = require('../config/db');
const { E } = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (user) => jwt.sign({ sub: user.id, role: user.role }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

async function userFromToken(token) {
  let payload;
  try { payload = jwt.verify(token, env.jwt.secret); } catch { throw E.unauthorized('Invalid or expired session'); }
  const [[user]] = await pool.query('SELECT id, name, email, phone, role, status FROM users WHERE id = ?', [payload.sub]);
  if (!user) throw E.unauthorized('Account no longer exists');
  if (user.status !== 'ACTIVE') throw E.forbidden('This account is suspended');
  return user;
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw E.unauthorized();
  req.user = await userFromToken(h.slice(7));
  next();
});

/** Allow only the listed global roles. Always enforced on the server. */
const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(E.forbidden());

module.exports = { signToken, userFromToken, authenticate, requireRole };
