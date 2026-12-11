import { useState } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import { MapPin, Phone, Globe, Clock, Ticket, Flag, BadgeCheck, Building2, Users, ShieldAlert } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useAsync } from '../hooks/useAsync';
import { useLiveRefresh } from '../hooks/useLiveRefresh';
import Button from '../components/ui/Button';
import Modal, { ConfirmDialog } from '../components/ui/Modal';
import { Textarea } from '../components/ui/Form';
import { Badge, Card, CardHeader } from '../components/ui/Layout';
import { Alert, Async } from '../components/ui/Feedback';
import { DAYS } from '../utils/format';

function Hours({ hours }) {
  const today = new Date().getDay();
  return (
    <ul className="grid gap-1 text-sm sm:grid-cols-2">
      {hours.map((h) => (<li key={h.dayOfWeek} className={`flex justify-between rounded px-2 py-1 ${h.dayOfWeek === today ? 'bg-brand-50 font-medium text-brand-800' : 'text-slate-600'}`}><span>{DAYS[h.dayOfWeek]}</span><span>{h.isClosed ? 'Closed' : `${h.opensAt} - ${h.closesAt}`}</span></li>))}
    </ul>
  );
}

export default function BusinessDetails() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const { user } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const profile = useAsync(() => api.get(`/businesses/${id}`), [id]);
  useLiveRefresh(['tokens:refresh', 'queue:updated'], profile.refresh);
  const [confirm, setConfirm] = useState(null);
  const [booking, setBooking] = useState(false);
  const [report, setReport] = useState(false); const [reason, setReason] = useState(''); const [reporting, setReporting] = useState(false);

  const askBook = (svc, branch) => {
    if (!user) { nav('/login', { state: { from: `/business/${id}?branch=${branch.id}` } }); return; }
    setConfirm({ svc, branch });
  };
  const book = async () => {
    setBooking(true);
    try { const t = await api.post('/tokens', { serviceId: confirm.svc.id }); toast.success(`Token ${t.code} booked!`); nav(`/tokens/${t.id}`, { state: { justBooked: true } }); }
    catch (e) { toast.error(e.message); setConfirm(null); profile.refresh(); } finally { setBooking(false); }
  };
  const sendReport = async () => {
    setReporting(true);
    try { await api.post('/reports', { organisationId: Number(id), reason }); toast.success('Thanks - the platform team will review this listing.'); setReport(false); setReason(''); }
    catch (e) { toast.error(e.details?.[0]?.message || e.message); } finally { setReporting(false); }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Async state={profile}>
        {(b) => {
          const branches = [...b.branches].sort((x, y) => (String(x.id) === sp.get('branch') ? -1 : 0) - (String(y.id) === sp.get('branch') ? -1 : 0));
          return (<>
            <Card className="p-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal">{b.category.name}</Badge>
                {b.verified && <Badge tone="green"><BadgeCheck className="h-3 w-3" />Verified by QueueSaathi</Badge>}
                {b.isGovernment && <Badge tone="amber"><Building2 className="h-3 w-3" />Government-type listing</Badge>}
                {b.isDemo && <Badge tone="slate">Demo data - not a real business</Badge>}
              </div>
              <h1 className="mt-3 text-3xl font-bold text-slate-900">{b.name}</h1>
              {b.description && <p className="mt-2 text-slate-600">{b.description}</p>}
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
                {b.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4" />{b.phone}</span>}
                {b.website && <a className="flex items-center gap-1.5 text-brand-700 hover:underline" href={b.website} target="_blank" rel="noopener noreferrer"><Globe className="h-4 w-4" />Website</a>}
              </div>
              {b.disclaimer && <Alert tone="warn" className="mt-4" title="Unofficial listing">{b.disclaimer}</Alert>}
              {user?.role === 'CUSTOMER' && <button onClick={() => setReport(true)} className="mt-4 flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-600"><Flag className="h-3.5 w-3.5" />Report this listing</button>}
            </Card>

            {user && user.role !== 'CUSTOMER' && <Alert tone="info" className="mt-4">You are signed in as a {user.role.replace('_', ' ').toLowerCase()}. Only customer accounts can book tokens.</Alert>}

            <div className="mt-6 space-y-6">
              {branches.length === 0 && <Alert tone="info">This business has not published any active branches yet.</Alert>}
              {branches.map((br) => (
                <Card key={br.id}>
                  <CardHeader title={br.name} subtitle={`${br.address}, ${br.area}, ${br.city}`}
                    action={<Badge tone={br.openNow ? 'green' : 'slate'}><Clock className="h-3 w-3" />{br.openNow ? 'Open now' : 'Closed now'}</Badge>} />
                  <div className="space-y-5 p-5">
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-600">
                      <span className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{br.latitude != null ? 'Location on file' : 'Exact coordinates not provided'}</span>
                      {br.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4" />{br.phone}</span>}
                      <span>{br.activeCounters} active counter{br.activeCounters === 1 ? '' : 's'}</span>
                    </div>
                    <div><h3 className="mb-2 text-sm font-semibold text-slate-800">Opening hours</h3><Hours hours={br.hours} /></div>
                    <div>
                      <h3 className="mb-2 text-sm font-semibold text-slate-800">Services & token availability</h3>
                      <div className="space-y-3">
                        {br.services.length === 0 && <p className="text-sm text-slate-400">No services published yet.</p>}
                        {br.services.map((s) => (
                          <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-4">
                            <div className="min-w-0 flex-1">
                              <p className="font-medium text-slate-900">{s.name}</p>
                              {s.description && <p className="text-sm text-slate-500">{s.description}</p>}
                              <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500"><span className="flex items-center gap-1"><Users className="h-3 w-3" />{s.waiting} waiting</span>{s.onlineBookingEnabled && <span>{s.tokensRemaining} tokens left today</span>}{s.avgServiceMinutes && <span>≈ {s.avgServiceMinutes} min per customer (provider estimate)</span>}</p>
                              {!s.bookable && <p className="mt-1 flex items-center gap-1 text-xs text-amber-700"><ShieldAlert className="h-3 w-3" />{s.reason}</p>}
                            </div>
                            <Button icon={Ticket} disabled={!s.bookable || (user && user.role !== 'CUSTOMER')} onClick={() => askBook(s, br)}>{s.bookable ? 'Book token' : 'Unavailable'}</Button>
                          </div>))}
                      </div>
                    </div>
                  </div>
                </Card>))}
            </div>
            {!user && <p className="mt-6 text-center text-sm text-slate-500"><Link className="font-medium text-brand-700 hover:underline" to="/login" state={{ from: `/business/${id}` }}>Log in</Link> or <Link className="font-medium text-brand-700 hover:underline" to="/register">create a free account</Link> to book a token.</p>}
          </>);
        }}
      </Async>
      <ConfirmDialog open={!!confirm} title="Book this token?" confirmLabel="Confirm booking" loading={booking} onClose={() => setConfirm(null)} onConfirm={book}
        message={confirm && `Book a token for "${confirm.svc.name}" at ${confirm.branch.name}? The server will check availability and give you the next queue number. There are currently ${confirm.svc.waiting} people waiting.`} />
      <Modal open={report} onClose={() => setReport(false)} title="Report this listing" footer={<><Button variant="secondary" onClick={() => setReport(false)}>Cancel</Button><Button variant="danger" loading={reporting} disabled={reason.trim().length < 10} onClick={sendReport}>Submit report</Button></>}>
        <Textarea label="What is wrong with this listing?" value={reason} onChange={(e) => setReason(e.target.value)} hint="Minimum 10 characters. An admin will review it." maxLength={500} />
      </Modal>
    </div>
  );
}
