import { useState } from 'react';
import { PhoneCall, Play, CheckCheck, UserX, XCircle, Users, Radio } from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import { useLiveStatus } from '../hooks/useLiveStatus';
import Button from './ui/Button';
import { ConfirmDialog } from './ui/Modal';
import { Card, CardHeader, StatusBadge, Badge } from './ui/Layout';
import { Table } from './ui/Table';
import { Async, EmptyState } from './ui/Feedback';
import { Select } from './ui/Form';
import { fmtTime } from '../utils/format';

/** Live queue board for one branch. `canOperate` = staff roles that may call/serve tokens. */
export default function QueueBoard({ branchId, canOperate = true, defaultCounterId }) {
  const toast = useToast(); const live = useLiveStatus();
  const q = useAsync(() => api.get(`/branches/${branchId}/queue`), [branchId]);
  useLiveRefresh(['queue:updated'], q.refresh, { branchId });
  const [serviceId, setServiceId] = useState(''); const [busy, setBusy] = useState(null); const [cancelTok, setCancelTok] = useState(null);

  const act = async (key, fn, okMsg) => {
    setBusy(key);
    try { await fn(); if (okMsg) toast.success(okMsg); } catch (e) { toast.error(e.message); } finally { setBusy(null); q.refresh(); }
  };
  const callNext = (counterId) => act(`c${counterId}`, () => api.post(`/branches/${branchId}/queue/call-next`, { counterId, ...(serviceId ? { serviceId: Number(serviceId) } : {}) }).then((t) => toast.info(`Called ${t.code}`)));
  const move = (t, to) => act(`${t.id}${to}`, () => api.post(`/tokens/${t.id}/transition`, { to }), to === 'COMPLETED' ? `${t.code} completed` : undefined);

  return (
    <Async state={q}>
      {(d) => (<div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold text-slate-900">{d.branch.name} - today's queue ({d.date})</h2>
            <p className="flex items-center gap-1 text-xs text-slate-500"><Radio className={`h-3 w-3 ${live ? 'text-emerald-500' : ''}`} />{live ? 'Updating live' : 'Reconnecting…'}</p></div>
          {canOperate && <div className="w-56"><Select label="Call from service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}><option value="">Any service (first come first served)</option>{d.services.filter((s) => s.isActive).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></div>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {d.services.map((s) => (<Card key={s.id} className="p-4"><p className="font-medium text-slate-900">{s.name}{!s.isActive && <Badge className="ml-2">inactive</Badge>}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600"><span><b className="text-amber-700">{s.waiting}</b> waiting</span><span><b className="text-sky-700">{s.called + s.serving}</b> in progress</span><span><b className="text-emerald-700">{s.completed}</b> done</span><span>{s.cancelled + s.noShow} cancelled/no-show</span></div></Card>))}
        </div>

        <Card><CardHeader title="Counters" subtitle={canOperate ? 'Call the next waiting token to a free counter' : 'Read-only view'} />
          <div className="grid gap-4 p-5 md:grid-cols-2">
            {d.counters.length === 0 && <p className="text-sm text-slate-400">No counters configured for this branch.</p>}
            {d.counters.map((c) => (
              <div key={c.id} className={`rounded-xl border p-4 ${c.id === defaultCounterId ? 'border-brand-600' : 'border-slate-200'} ${c.isActive ? '' : 'opacity-60'}`}>
                <div className="flex items-center justify-between"><p className="font-semibold">{c.name}{c.id === defaultCounterId && <Badge tone="teal" className="ml-2">yours</Badge>}</p>{!c.isActive && <Badge>inactive</Badge>}</div>
                {c.current ? (<div className="mt-3">
                  <div className="flex items-center gap-3"><span className="text-3xl font-extrabold text-brand-800">{c.current.code}</span><StatusBadge status={c.current.status} /></div>
                  <p className="text-sm text-slate-500">{c.current.customerName} · {c.current.service.name}</p>
                  {canOperate && <div className="mt-3 flex flex-wrap gap-2">
                    {c.current.status === 'CALLED' && <><Button size="sm" icon={Play} loading={busy === `${c.current.id}SERVING`} onClick={() => move(c.current, 'SERVING')}>Start serving</Button>
                      <Button size="sm" variant="secondary" icon={UserX} loading={busy === `${c.current.id}NO_SHOW`} onClick={() => move(c.current, 'NO_SHOW')}>No-show</Button></>}
                    {c.current.status === 'SERVING' && <Button size="sm" variant="accent" icon={CheckCheck} loading={busy === `${c.current.id}COMPLETED`} onClick={() => move(c.current, 'COMPLETED')}>Complete</Button>}
                  </div>}
                </div>) : (<div className="mt-3"><p className="text-sm text-slate-400">Free</p>
                  {canOperate && c.isActive && <Button className="mt-2" icon={PhoneCall} loading={busy === `c${c.id}`} disabled={d.waiting.length === 0} onClick={() => callNext(c.id)}>Call next</Button>}</div>)}
              </div>))}
          </div></Card>

        <Card><CardHeader title={`Waiting (${d.waiting.length})`} />
          {d.waiting.length === 0 ? <div className="p-5"><EmptyState icon={Users} title="Nobody is waiting" message="New online bookings appear here instantly." /></div> : (
            <Table rowKey="id" columns={[
              { key: 'code', header: 'Token', render: (t) => <b className="text-brand-800">{t.code}</b> }, { key: 'customerName', header: 'Customer' },
              { key: 'service', header: 'Service', render: (t) => t.service.name }, { key: 'bookedAt', header: 'Booked', render: (t) => fmtTime(t.bookedAt) },
              ...(canOperate ? [{ key: 'a', header: '', render: (t) => <Button size="sm" variant="ghost" icon={XCircle} onClick={() => setCancelTok(t)}>Cancel</Button> }] : [])]} rows={d.waiting} />)}
        </Card>

        <Card><CardHeader title="Recently finished" />
          <Table rowKey="id" empty="Nothing finished yet today" columns={[{ key: 'code', header: 'Token', render: (t) => <b>{t.code}</b> }, { key: 'customerName', header: 'Customer' }, { key: 'service', header: 'Service', render: (t) => t.service.name }, { key: 'status', header: 'Result', render: (t) => <StatusBadge status={t.status} /> }]} rows={d.finished} /></Card>
        <ConfirmDialog open={!!cancelTok} danger title="Cancel this token?" message={cancelTok && `Cancel ${cancelTok.code} for ${cancelTok.customerName}? They will be notified.`} confirmLabel="Cancel token" loading={!!busy}
          onClose={() => setCancelTok(null)} onConfirm={async () => { await act('cancel', () => api.post(`/tokens/${cancelTok.id}/transition`, { to: 'CANCELLED' }), 'Token cancelled'); setCancelTok(null); }} />
      </div>)}
    </Async>
  );
}
