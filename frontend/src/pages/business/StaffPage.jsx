import { useState } from 'react';
import { UserPlus, Trash2, Shield } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useOrg } from '../../context/OrgContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import Modal, { ConfirmDialog } from '../../components/ui/Modal';
import { Input, Select, fieldErrors } from '../../components/ui/Form';
import { Badge, Card, PageHeader, StatusBadge } from '../../components/ui/Layout';
import { Alert, Async } from '../../components/ui/Feedback';
import { Table } from '../../components/ui/Table';
import { OrgBar, needsApproval } from './shared';

const blank = { name: '', email: '', phone: '', password: '', memberRole: 'COUNTER_STAFF', branchId: '', counterId: '' };

export default function StaffPage() {
  const { user } = useAuth(); const { org } = useOrg(); const toast = useToast();
  const members = useAsync(() => api.get(`/organisations/${org.id}/members`), [org.id]);
  const branches = useAsync(() => api.get(`/organisations/${org.id}/branches`), [org.id]);
  const [open, setOpen] = useState(false); const [f, setF] = useState(blank); const [e, setE] = useState({}); const [busy, setBusy] = useState(false); const [del, setDel] = useState(null);
  const counters = useAsync(() => (f.branchId ? api.get(`/branches/${f.branchId}/counters`) : Promise.resolve([])), [f.branchId]);
  const isOwner = user.role === 'BUSINESS_OWNER';
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.value, ...(k === 'branchId' ? { counterId: '' } : {}) });
  const save = async (ev) => {
    ev.preventDefault(); setBusy(true); setE({});
    try { await api.post(`/organisations/${org.id}/members`, { ...f, phone: f.phone || undefined, branchId: f.branchId ? Number(f.branchId) : undefined, counterId: f.counterId ? Number(f.counterId) : undefined }); toast.success('Account created. Share the password securely with them.'); setOpen(false); setF(blank); members.refresh(); }
    catch (x) { setE(fieldErrors(x)); toast.error(x.message); } finally { setBusy(false); }
  };
  const remove = async () => { setBusy(true); try { await api.del(`/organisations/${org.id}/members/${del.id}`); toast.success('Member removed'); setDel(null); members.refresh(); } catch (x) { toast.error(x.message); } finally { setBusy(false); } };
  return (
    <>
      <OrgBar />
      <PageHeader title="Staff & permissions" subtitle="Counter staff operate queues for one branch; organisation admins manage the business." action={<Button icon={UserPlus} disabled={needsApproval(org)} onClick={() => setOpen(true)}>Add team member</Button>} />
      <Alert tone="info" className="mb-4" title="Permission summary"><span className="flex items-start gap-2"><Shield className="mt-0.5 h-4 w-4 shrink-0" />Counter staff: call/serve/complete tokens for their assigned branch only. Organisation admins: manage branches, services, counters, staff and analytics. Only the owner can add organisation admins.</span></Alert>
      <Card><Async state={members}>{(rows) => <Table rowKey="id" columns={[
        { key: 'name', header: 'Name', render: (m) => <div><p className="font-medium">{m.name}</p><p className="text-xs text-slate-500">{m.email}</p></div> },
        { key: 'member_role', header: 'Role', render: (m) => <Badge tone={m.member_role === 'OWNER' ? 'purple' : m.member_role === 'ORG_ADMIN' ? 'blue' : 'teal'}>{m.member_role.replace('_', ' ')}</Badge> },
        { key: 'branch_name', header: 'Branch / counter', render: (m) => (m.branch_name ? `${m.branch_name}${m.counter_name ? ` · ${m.counter_name}` : ''}` : '-') },
        { key: 'status', header: 'Status', render: (m) => <StatusBadge status={m.status} /> },
        { key: 'a', header: '', render: (m) => m.member_role !== 'OWNER' && (isOwner || m.member_role === 'COUNTER_STAFF') && <Button size="sm" variant="ghost" icon={Trash2} aria-label={`Remove ${m.name}`} onClick={() => setDel(m)}>Remove</Button> }]} rows={rows} />}</Async></Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add team member" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={busy} onClick={save}>Create account</Button></>}>
        <form onSubmit={save} className="space-y-4">
          <Select label="Role" value={f.memberRole} onChange={set('memberRole')}><option value="COUNTER_STAFF">Counter staff</option>{isOwner && <option value="ORG_ADMIN">Organisation admin</option>}</Select>
          <Input label="Full name" value={f.name} onChange={set('name')} error={e.name} required /><Input label="Email" type="email" value={f.email} onChange={set('email')} error={e.email} required />
          <Input label="Phone" value={f.phone} onChange={set('phone')} error={e.phone} /><Input label="Temporary password" type="password" value={f.password} onChange={set('password')} error={e.password} hint="At least 8 characters with a letter and a number" required />
          {f.memberRole === 'COUNTER_STAFF' && <><Select label="Assigned branch" value={f.branchId} onChange={set('branchId')} error={e.branchId} required><option value="">Select…</option>{(branches.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
            <Select label="Default counter (optional)" value={f.counterId} onChange={set('counterId')} disabled={!f.branchId}><option value="">None</option>{(counters.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></>}
        </form>
      </Modal>
      <ConfirmDialog open={!!del} danger title="Remove team member?" message={del && `${del.name} will lose access to this business and their account will be suspended.`} confirmLabel="Remove" loading={busy} onConfirm={remove} onClose={() => setDel(null)} />
    </>
  );
}
