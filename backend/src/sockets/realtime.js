// Thin emitter used by services after a DB commit. MySQL stays the source of truth;
// sockets only push "something changed" payloads to authorised rooms.
let io = null;
const setIo = (instance) => { io = instance; };
const emit = (room, event, payload) => { if (io) io.to(room).emit(event, payload); };
module.exports = {
  setIo,
  emitToBranch: (branchId, event, payload) => emit(`branch:${branchId}`, event, payload),
  emitToUser: (userId, event, payload) => emit(`user:${userId}`, event, payload),
};
