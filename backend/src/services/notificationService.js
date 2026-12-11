const { pool } = require('../config/db');
const { E } = require('../utils/AppError');

async function create(conn, userId, title, message, tokenId = null) {
  const [r] = await (conn || pool).query('INSERT INTO notifications (user_id, token_id, title, message) VALUES (?,?,?,?)', [userId, tokenId, title, message]);
  return { id: r.insertId, userId, title, message, tokenId };
}
async function list(userId) {
  const [rows] = await pool.query('SELECT id, token_id, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50', [userId]);
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) unread FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return { items: rows, unread };
}
async function markRead(userId, id) {
  const [r] = await pool.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, userId]);
  if (!r.affectedRows) throw E.notFound('Notification not found');
}
const markAllRead = (userId) => pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [userId]);
module.exports = { create, list, markRead, markAllRead };
