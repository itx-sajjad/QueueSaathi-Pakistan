const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const { pool, withTransaction } = require('../config/db');
const env = require('../config/env');
const { E } = require('../utils/AppError');
const { signToken } = require('../middleware/auth');
const { audit } = require('./auditService');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, status: u.status });
// A fixed hash so login takes similar time whether or not the email exists (avoids user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.bcryptRounds);

async function register({ name, email, phone, password, role }, ip) {
  const [[exists]] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
  if (exists) throw E.conflict('An account with this email already exists', 'EMAIL_TAKEN');
  const hash = await bcrypt.hash(password, env.bcryptRounds);
  const [r] = await pool.query('INSERT INTO users (name,email,phone,password_hash,role) VALUES (?,?,?,?,?)', [name, email, phone || null, hash, role]);
  const user = { id: r.insertId, name, email, phone: phone || null, role, status: 'ACTIVE' };
  await audit(null, { actorId: user.id, action: 'USER_REGISTERED', entityType: 'user', entityId: user.id, details: { role }, ip });
  return { user: publicUser(user), token: signToken(user) };
}

async function login({ email, password }, ip) {
  const [[u]] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
  const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY_HASH);
  if (!u || !ok) {
    await audit(null, { action: 'LOGIN_FAILED', entityType: 'user', entityId: u ? u.id : null, details: { email }, ip });
    throw E.unauthorized('Incorrect email or password');
  }
  if (u.status !== 'ACTIVE') throw E.forbidden('This account is suspended. Contact support.');
  return { user: publicUser(u), token: signToken(u) };
}

async function updateProfile(userId, { name, phone }) {
  await pool.query('UPDATE users SET name = ?, phone = ? WHERE id = ?', [name, phone || null, userId]);
  const [[u]] = await pool.query('SELECT id,name,email,phone,role,status FROM users WHERE id = ?', [userId]);
  return publicUser(u);
}

async function changePassword(userId, { currentPassword, newPassword }, ip) {
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (!(await bcrypt.compare(currentPassword, u.password_hash))) throw E.badRequest('Current password is incorrect', 'WRONG_PASSWORD');
  await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(newPassword, env.bcryptRounds), userId]);
  await audit(null, { actorId: userId, action: 'PASSWORD_CHANGED', entityType: 'user', entityId: userId, ip });
}

/** No email service in this version: the reset token is returned ONLY in non-production environments. */
async function forgotPassword({ email }, ip) {
  const [[u]] = await pool.query('SELECT id FROM users WHERE email = ? AND status = "ACTIVE"', [email]);
  const generic = { message: 'If that email is registered, a reset link has been prepared.' };
  if (!u) return generic;
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  await pool.query('INSERT INTO recovery_requests (user_id, token_hash, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 30 MINUTE))', [u.id, hash]);
  await audit(null, { actorId: u.id, action: 'PASSWORD_RESET_REQUESTED', entityType: 'user', entityId: u.id, ip });
  return env.exposeRecoveryToken ? { ...generic, devResetToken: raw } : generic;
}

async function resetPassword({ token, newPassword }, ip) {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  await withTransaction(async (conn) => {
    const [[rr]] = await conn.query('SELECT * FROM recovery_requests WHERE token_hash = ? AND used_at IS NULL AND expires_at > NOW() FOR UPDATE', [hash]);
    if (!rr) throw E.badRequest('This reset link is invalid or has expired', 'INVALID_RESET_TOKEN');
    await conn.query('UPDATE users SET password_hash = ? WHERE id = ?', [await bcrypt.hash(newPassword, env.bcryptRounds), rr.user_id]);
    await conn.query('UPDATE recovery_requests SET used_at = NOW() WHERE id = ?', [rr.id]);
    await audit(conn, { actorId: rr.user_id, action: 'PASSWORD_RESET_COMPLETED', entityType: 'user', entityId: rr.user_id, ip });
  });
}

module.exports = { register, login, updateProfile, changePassword, forgotPassword, resetPassword, publicUser };
