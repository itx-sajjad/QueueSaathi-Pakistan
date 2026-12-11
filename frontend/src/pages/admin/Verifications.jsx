import { useState } from 'react';
import { Check, X, Eye, Power } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Tabs from '../../components/ui/Tabs';
import { Input, Textarea } from '../../components/ui/Form';
import { Badge, Card, PageHeader, StatusBadge } from '../../components/ui/Layout';
import { Alert, Async } from '../../components/ui/Feedback';
import { Table } from '../../components/ui/Table';
import { fmtDate } from '../../utils/format';

export default function Verifications() {
  const toast = useToast(); const [status, setStatus] = useState('PENDING'); const [q, setQ] = useState('');
  const list = useAsync(() => api.get('/admin/organisations', { status: status || undefined, q: q || undefined }), [status, q]);
  const [sel, setSel] = useState(null); const detail = useAsync(() => (sel ? api.get(`/admin/organisations/${sel}`) : Promise.resolve(null)), [sel]);
  const [reason, setReason] = useState(''); const [busy, setBusy] = useState(false);
  const review = async (decision) => {
    setBusy(true);
    try { await api.post(`/admin/organisations/${sel}/review`, { decision, reason: reason || undefined }); toast.success(decision === 'APPROVE' ? 'Business approved - it is now publicly listed' : 'Business rejected'); setSel(null); setReason(''); list.refresh(); }
    catch (x) { toast.error(x.details?.[0]?.message || x.message); } finally { setBusy(false); }
  };
  const toggleActive = async (d) => { try { await api.patch(`/admin/organisations/${d.id}/active`, { isActive: !d.is_active }); toast.success(d.is_active ? 'Listing deactivated' : 'Listing reactivated'); detail.refresh(); list.refresh(); } catch (x) { toast.error(x.message); } };
  return (
    <>
      <PageHeader title="Business verification" subtitle="Approve or reject provider registrations. The verified badge only appears after approval." />
      <Tabs value={status} onChange={setStatus} tabs={[{ value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: '', label: 'All' }]} />
      <div className="mb-4 max-w-sm"><Input aria-label="Search" placeholder="Search business or owner email" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Card><Async state={list}>{(d) => <Table rowKey="id" empty="No businesses in this list" columns={[
        { key: 'name', header: 'Business', render: (o) => <div><p className="font-medium">{o.name}</p><p className="text-xs text-slate-500">{o.category_name} · {o.owner_name} ({o.owner_email})</p></div> },
        { key: 'flags', header: '', render: (o) => <span className="flex gap-1">{o.is_government ? <Badge tone="amber">Gov-type</Badge> : null}{o.is_demo ? <Badge>Demo</Badge> : null}{!o.is_active ? <Badge tone="red">Deactivated</Badge> : null}</span> },
        { key: 'branch_count', header: 'Branches' }, { key: 'document_count', header: 'Docs' }, { key: 'created_at', header: 'Submitted', render: (o) => fmtDate(o.created_at) },
        { key: 'verification_status', header: 'Status', render: (o) => <StatusBadge status={o.verification_status} /> },
        { key: 'a', header: '', render: (o) => <Button size="sm" variant="secondary" icon={Eye} onClick={() => { setSel(o.id); setReason(''); }}>Review</Button> }]} rows={d.items} />}</Async></Card>

      <Modal wide open={!!sel} onClose={() => setSel(null)} title="Review business"
        footer={detail.data && <><Button variant="secondary" onClick={() => setSel(null)}>Close</Button>
          <Button variant="danger" icon={X} loading={busy} onClick={() => review('REJECT')} disabled={reason.trim().length < 5}>Reject</Button>
          <Button icon={Check} loading={busy} onClick={() => review('APPROVE')} disabled={detail.data.verification_status === 'APPROVED'}>Approve</Button></>}>
        <Async state={detail}>{(d) => d && (<div className="space-y-4 text-sm">
          <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-semibold">{d.name}</h3><StatusBadge status={d.verification_status} />{d.is_demo ? <Badge>Demo</Badge> : null}</div>
          <p className="text-slate-600">{d.description || 'No description'}</p>
          <dl className="grid gap-2 sm:grid-cols-2"><div><dt className="text-slate-400">Category</dt><dd>{d.category_name}</dd></div><div><dt className="text-slate-400">Owner</dt><dd>{d.owner_name} · {d.owner_email}</dd></div><div><dt className="text-slate-400">Phone</dt><dd>{d.phone || '-'}</dd></div><div><dt className="text-slate-400">Government-type</dt><dd>{d.is_government ? 'Yes (listing will show unofficial notice)' : 'No'}</dd></div></dl>
          {d.is_government ? <Alert tone="warn">Ensure the listing does not imply official endorsement or integration with a government body.</Alert> : null}
          <div><h4 className="font-semibold">Documents ({d.documents.length})</h4>{d.documents.length ? <ul className="mt-1 list-disc pl-5 text-slate-600">{d.documents.map((x) => <li key={x.id}>{x.doc_type}: {x.title}{x.reference ? ` (${x.reference})` : ''}</li>)}</ul> : <p className="text-slate-400">No documents submitted</p>}</div>
          <div><h4 className="font-semibold">Branches ({d.branches.length})</h4>{d.branches.length ? <ul className="list-disc pl-5 text-slate-600">{d.branches.map((x) => <li key={x.id}>{x.name} - {x.area}, {x.city}</li>)}</ul> : <p className="text-slate-400">None yet</p>}</div>
          {d.rejection_reason && <Alert tone="error" title="Previous rejection reason">{d.rejection_reason}</Alert>}
          <Textarea label="Reason (required to reject)" value={reason} onChange={(e) => setReason(e.target.value)} hint="Shown to the business owner" />
          {d.verification_status === 'APPROVED' && <Button variant="secondary" size="sm" icon={Power} onClick={() => toggleActive(d)}>{d.is_active ? 'Deactivate listing' : 'Reactivate listing'}</Button>}
        </div>)}</Async>
      </Modal>
    </>
  );
}
