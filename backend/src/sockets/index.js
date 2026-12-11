const { Server } = require('socket.io');
const env = require('../config/env');
const { pool } = require('../config/db');
const { userFromToken } = require('../middleware/auth');
const realtime = require('./realtime');

/**
 * Socket.IO setup.
 *  - Every connection must present a valid JWT (handshake auth.token) of an ACTIVE user.
 *  - Each user is auto-joined to their private room  user:<id>  (token updates, notifications).
 *  - Staff may subscribe to  branch:<id>  only if they belong to that branch's organisation
 *    (counter staff: only their assigned branch). Customers can never join branch rooms.
 *  The database remains the source of truth; events only tell clients to refresh.
 */
function init(httpServer) {
  const io = new Server(httpServer, { cors: { origin: env.clientOrigins, credentials: true } });
  realtime.setIo(io);

  io.use(async (socket, next) => {
    try { socket.data.user = await userFromToken(socket.handshake.auth?.token || ''); next(); }
    catch { next(new Error('Unauthorized')); }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    socket.join(`user:${user.id}`);

    socket.on('branch:subscribe', async (branchId, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const id = Number(branchId);
        if (!Number.isInteger(id) || id <= 0) return reply({ ok: false, error: 'Invalid branch' });
        const [[b]] = await pool.query('SELECT id, organisation_id FROM branches WHERE id = ?', [id]);
        if (!b) return reply({ ok: false, error: 'Not allowed' });
        let allowed = user.role === 'SUPER_ADMIN';
        if (!allowed && user.role !== 'CUSTOMER') {
          const [[m]] = await pool.query('SELECT member_role, branch_id FROM organisation_members WHERE organisation_id = ? AND user_id = ?', [b.organisation_id, user.id]);
          allowed = !!m && (m.member_role !== 'COUNTER_STAFF' || m.branch_id === id);
        }
        if (!allowed) return reply({ ok: false, error: 'Not allowed' });
        socket.join(`branch:${id}`);
        reply({ ok: true });
      } catch { reply({ ok: false, error: 'Server error' }); }
    });
    socket.on('branch:unsubscribe', (branchId) => socket.leave(`branch:${Number(branchId)}`));
  });
  return io;
}
module.exports = { init };
