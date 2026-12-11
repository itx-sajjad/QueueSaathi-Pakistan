import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import api from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { fmtDateTime } from '../utils/format';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const n = useAsync(() => api.get('/notifications'), []);
  useLiveRefresh(['notification:new'], n.refresh);
  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close); return () => document.removeEventListener('mousedown', close);
  }, []);
  const unread = n.data?.unread || 0;
  const readAll = async () => { await api.post('/notifications/read-all'); n.refresh(); };
  return (
    <div className="relative" ref={box}>
      <button onClick={() => setOpen((o) => !o)} aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} aria-expanded={open} className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100">
        <Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b px-4 py-3"><p className="text-sm font-semibold">Notifications</p>{unread > 0 && <button onClick={readAll} className="text-xs text-brand-700 hover:underline">Mark all read</button>}</div>
          <ul className="max-h-80 divide-y overflow-y-auto">
            {(n.data?.items || []).length === 0 && <li className="px-4 py-8 text-center text-sm text-slate-400">No notifications yet</li>}
            {(n.data?.items || []).map((i) => (
              <li key={i.id} className={`px-4 py-3 text-sm ${i.is_read ? '' : 'bg-brand-50'}`}><p className="font-medium text-slate-800">{i.title}</p><p className="text-slate-600">{i.message}</p><p className="mt-1 text-xs text-slate-400">{fmtDateTime(i.created_at)}</p></li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
