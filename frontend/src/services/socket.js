import { io } from 'socket.io-client';
import { TOKEN_KEY } from './api';

const URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
let socket = null;

/** One authenticated socket per session. The server verifies the JWT and room permissions. */
export function connectSocket() {
  const token = localStorage.getItem(TOKEN_KEY);
  if (!token) return null;
  if (socket && socket.auth?.token === token) return socket;
  if (socket) socket.close();
  socket = io(URL, { auth: { token }, transports: ['websocket', 'polling'], reconnectionDelayMax: 5000 });
  return socket;
}
export function disconnectSocket() { if (socket) { socket.close(); socket = null; } }
export const getSocket = () => socket;
