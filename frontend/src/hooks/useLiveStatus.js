import { useEffect, useState } from 'react';
import { getSocket } from '../services/socket';
export function useLiveStatus() {
  const [connected, setConnected] = useState(!!getSocket()?.connected);
  useEffect(() => {
    const s = getSocket(); if (!s) return undefined;
    const on = () => setConnected(true), off = () => setConnected(false);
    s.on('connect', on); s.on('disconnect', off); setConnected(s.connected);
    return () => { s.off('connect', on); s.off('disconnect', off); };
  }, []);
  return connected;
}
