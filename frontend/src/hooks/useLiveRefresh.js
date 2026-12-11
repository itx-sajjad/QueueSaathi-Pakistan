import { useEffect, useRef } from 'react';
import { getSocket } from '../services/socket';

/**
 * Calls `onChange` whenever one of the given socket events arrives (debounced).
 * Optionally subscribes to a branch room (server checks permission).
 * REST stays the source of truth: the event only triggers a refetch.
 */
export function useLiveRefresh(events, onChange, { branchId } = {}) {
  const cb = useRef(onChange); cb.current = onChange;
  useEffect(() => {
    const s = getSocket(); if (!s) return undefined;
    let timer; const handler = () => { clearTimeout(timer); timer = setTimeout(() => cb.current(), 250); };
    const subscribe = () => { if (branchId) s.emit('branch:subscribe', branchId, () => {}); };
    events.forEach((e) => s.on(e, handler));
    s.on('connect', subscribe); if (s.connected) subscribe();
    return () => { clearTimeout(timer); events.forEach((e) => s.off(e, handler)); s.off('connect', subscribe); if (branchId) s.emit('branch:unsubscribe', branchId); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId, events.join(',')]);
}
