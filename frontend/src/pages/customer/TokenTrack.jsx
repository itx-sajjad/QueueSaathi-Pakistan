import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, Clock, Users, XCircle, CheckCircle2, Radio, Phone } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { useLiveStatus } from '../../hooks/useLiveStatus';
import Button from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Modal';
import { Card, CardHeader, StatusBadge } from '../../components/ui/Layout';
import { Alert, Async } from '../../components/ui/Feedback';
import { fmtDateTime, fmtTime } from '../../utils/format';
import { estimateText } from './TokenCard';

const STEPS = ['WAITING', 'CALLED', 'SERVING', 'COMPLETED'];

export default function TokenTrack() {
  const { id } = useParams();
  const loc = useLocation(); const toast = useToast(); const live = useLiveStatus();
  const t = useAsync(() => api.get(`/tokens/${id}`), [id]);
  useLiveRefresh(['token:updated', 'tokens:refresh'], t.refresh);
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState(false);
  const cancel = async () => { setBusy(true); try { await api.post(`/tokens/${id}/cancel`); toast.success('Token cancelled'); setConfirm(false); t.refresh(); } catch (e) { toast.error(e.message); setConfirm(false); t.refresh(); } finally { setBusy(false); } };
  return (
    <>
      <Link to="/customer" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" />My tokens</Link>
      <Async state={t}>
        {(k) => {
          const stepIdx = STEPS.indexOf(k.status); const done = ['COMPLETED'].includes(k.status); const ended = ['CANCELLED', 'NO_SHOW'].includes(k.status);
          return (<div className="mx-auto max-w-2xl space-y-5">
            {loc.state?.justBooked && <Alert tone="success" title="Booking confirmed">Your token has been reserved. Keep this page open - it updates live{live ? '' : ' (connecting…)'}.</Alert>}
            <Card className="overflow-hidden">
              <div className="bg-gradient-to-br from-brand-800 to-brand-600 p-6 text-center text-white">
                <p className="text-xs uppercase tracking-widest text-brand-100">Your token</p>
                <p className="mt-1 text-6xl font-extrabold tracking-tight" aria-label={`Token ${k.code}`}>{k.code}</p>
                <div className="mt-3 flex justify-center"><span className="rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand-800"><StatusBadge status={k.status} /></span></div>
              </div>
              <div className="space-y-4 p-5">
                {k.status === 'CALLED' && <Alert tone="info" title="You are being called!">Please go to <strong>{k.counter?.name || 'the counter'}</strong> now.</Alert>}
                {k.status === 'SERVING' && <Alert tone="info" title="Service in progress">You are being served at {k.counter?.name}.</Alert>}
                {k.status === 'COMPLETED' && <Alert tone="success" title="Completed" ><span className="flex items-center gap-1"><CheckCircle2 className="h-4 w-4" />Thank you for using QueueSaathi.</span></Alert>}
                {k.status === 'NO_SHOW' && <Alert tone="warn" title="Marked as no-show">The branch marked this token as no-show after calling it. You can book a new token.</Alert>}
                {k.status === 'CANCELLED' && <Alert tone="info">This token was cancelled.</Alert>}

                {k.queue && k.status === 'WAITING' && (
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-lg bg-amber-50 p-4"><Users className="mx-auto h-5 w-5 text-amber-600" /><p className="mt-1 text-3xl font-bold text-amber-800">{k.queue.position}</p><p className="text-xs text-amber-700">Your position ({k.queue.waitingAhead} ahead)</p></div>
                    <div className="rounded-lg bg-sky-50 p-4"><Clock className="mx-auto h-5 w-5 text-sky-600" /><p className="mt-1 text-lg font-bold text-sky-800">{k.queue.estimatedMinutes === null ? 'Unavailable' : k.queue.estimatedMinutes === 0 ? 'You are next' : `≈ ${k.queue.estimatedMinutes} min`}</p><p className="text-xs text-sky-700">{k.queue.estimatedMinutes === null ? 'Provider has not set a service time' : estimateText(k.queue).replace(/^≈ \d+ min ?/, '') || 'Estimated wait'}</p></div>
                  </div>)}
                {k.queue && k.status === 'WAITING' && <p className="text-xs text-slate-400">Estimates are a rough guide: people ahead ÷ active counters × average service time. Real waiting time can differ.</p>}

                {!ended && (
                  <ol className="flex items-center justify-between text-xs" aria-label="Progress">
                    {STEPS.map((s, i) => (<li key={s} className="flex flex-1 flex-col items-center gap-1"><span className={`flex h-7 w-7 items-center justify-center rounded-full font-bold ${i <= stepIdx || done ? 'bg-brand-700 text-white' : 'bg-slate-200 text-slate-500'}`}>{i + 1}</span><span className={i <= stepIdx ? 'font-medium text-slate-800' : 'text-slate-400'}>{s[0] + s.slice(1).toLowerCase()}</span></li>))}
                  </ol>)}

                <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                  <div><dt className="text-slate-400">Service</dt><dd className="font-medium">{k.service.name}</dd></div>
                  <div><dt className="text-slate-400">Business</dt><dd className="font-medium"><Link className="text-brand-700 hover:underline" to={`/business/${k.organisation.id}`}>{k.organisation.name}</Link></dd></div>
                  <div><dt className="text-slate-400">Branch</dt><dd className="flex items-start gap-1 font-medium"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />{k.branch.name}, {k.branch.address}</dd></div>
                  <div><dt className="text-slate-400">Booked</dt><dd className="font-medium">{fmtDateTime(k.bookedAt)}</dd></div>
                  <div><dt className="text-slate-400">Queue number</dt><dd className="font-medium">#{k.queueNumber} for {k.queueDate}</dd></div>
                  {k.counter && <div><dt className="text-slate-400">Counter</dt><dd className="font-medium">{k.counter.name}</dd></div>}
                </dl>
                <p className="flex items-center gap-1 text-xs text-slate-400"><Radio className={`h-3 w-3 ${live ? 'text-emerald-500' : ''}`} />{live ? 'Live updates connected' : 'Live updates reconnecting - page also refreshes when you reopen it'}</p>
                {k.status === 'WAITING' && <Button variant="danger" icon={XCircle} onClick={() => setConfirm(true)}>Cancel token</Button>}
              </div>
            </Card>
            <Card><CardHeader title="Status history" />
              <ol className="divide-y divide-slate-100">{k.events.map((e) => (<li key={e.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm"><span className="flex items-center gap-2"><StatusBadge status={e.to_status} /><span className="text-slate-500">{e.note}</span></span><span className="text-slate-400">{fmtTime(e.created_at)}</span></li>))}</ol></Card>
            {k.status === 'WAITING' && <p className="text-center text-xs text-slate-400">Tokens can be cancelled only while waiting. Once called, please contact the branch.<Phone className="ml-1 inline h-3 w-3" /></p>}
          </div>);
        }}
      </Async>
      <ConfirmDialog open={confirm} danger title="Cancel this token?" message="You will lose your place in the queue. This cannot be undone." confirmLabel="Yes, cancel token" loading={busy} onConfirm={cancel} onClose={() => setConfirm(false)} />
    </>
  );
}
