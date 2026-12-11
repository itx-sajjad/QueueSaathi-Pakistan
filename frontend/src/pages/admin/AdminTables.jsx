import { useState } from 'react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Form';
import { Badge, Card, PageHeader, StatusBadge } from '../../components/ui/Layout';
import { Async } from '../../components/ui/Feedback';
import { Pagination, Table } from '../../components/ui/Table';
import { fmtDateTime, fmtDate, ROLE_LABEL } from '../../utils/format';

export function Users() {
  const { user } = useAuth(); const toast = useToast();
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [page, setPage] = useState(1); const [target, setTarget] = useState(null); const [busy, setBusy] = useState(false);
  const list = useAsync(() => api.get('/admin/users', { q: q || undefined, role: role || undefined, page }), [q, role, page]);
  const toggle = async () => { setBusy(true); try { await api.patch(`/admin/users/${target.id}/status`, { status: target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE' }); toast.success('User updated'); setTarget(null); list.refresh(); } catch (x) { toast.error(x.message); setTarget(null); } finally { setBusy(false); } };
  return (<>
    <PageHeader title="Users" subtitle="Manage accounts and handle misuse. Suspended users lose access immediately." />
    <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_220px]"><Input aria-label="Search users" placeholder="Search name or email" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
      <Select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}><option value="">All roles</option>{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></div>
    <Card><Async state={list}>{(d) => (<><Table rowKey="id" columns={[
      { key: 'name', header: 'User', render: (u) => <div><p className="font-medium">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
      { key: 'role', header: 'Role', render: (u) => <Badge tone="teal">{ROLE_LABEL[u.role]}</Badge> }, { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> }, { key: 'created_at', header: 'Joined', render: (u) => fmtDate(u.created_at) },
      { key: 'a', header: '', render: (u) => u.role !== 'SUPER_ADMIN' && u.id !== user.id && <Button size="sm" variant="secondary" onClick={() => setTarget(u)}>{u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}</Button> }]} rows={d.items} />
      <Pagination page={page} totalPages={Math.ceil(d.total / d.limit)} onPage={setPage} /></>)}</Async></Card>
    <ConfirmDialog open={!!target} danger={target?.status === 'ACTIVE'} title={target?.status === 'ACTIVE' ? 'Suspend this user?' : 'Reactivate this user?'} message={target && `${target.name} (${target.email})`} loading={busy} onConfirm={toggle} onClose={() => setTarget(null)} />
  </>);
}

export function Reports() {
  const toast = useToast(); const [status, setStatus] = useState('OPEN');
  const list = useAsync(() => api.get('/admin/reports', { status: status || undefined }), [status]);
  const resolve = async (r, s) => { try { await api.patch(`/admin/reports/${r.id}`, { status: s }); toast.success('Report updated'); list.refresh(); } catch (x) { toast.error(x.message); } };
  return (<>
    <PageHeader title="Reported listings" subtitle="Reports submitted by customers." />
    <div className="mb-4 w-56"><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="OPEN">Open</option><option value="RESOLVED">Resolved</option><option value="DISMISSED">Dismissed</option><option value="">All</option></Select></div>
    <Card><Async state={list}>{(rows) => <Table rowKey="id" empty="No reports" columns={[
      { key: 'organisation_name', header: 'Business', render: (r) => <b>{r.organisation_name}</b> }, { key: 'reason', header: 'Reason', className: 'max-w-sm whitespace-normal' }, { key: 'reporter_name', header: 'Reported by' },
      { key: 'created_at', header: 'Date', render: (r) => fmtDate(r.created_at) }, { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
      { key: 'a', header: '', render: (r) => r.status === 'OPEN' && <span className="flex gap-2"><Button size="sm" onClick={() => resolve(r, 'RESOLVED')}>Resolve</Button><Button size="sm" variant="secondary" onClick={() => resolve(r, 'DISMISSED')}>Dismiss</Button></span> }]} rows={rows} />}</Async></Card></>);
}

const ACTIONS = ['', 'USER_REGISTERED', 'LOGIN_FAILED', 'ORG_SUBMITTED', 'ORG_APPROVED', 'ORG_REJECTED', 'ORG_RESUBMITTED', 'TOKEN_BOOKED', 'TOKEN_CALLED', 'TOKEN_COMPLETED', 'TOKEN_CANCELLED', 'USER_SUSPENDED', 'MEMBER_ADDED', 'BRANCH_CREATED', 'LISTING_REPORTED'];
export function AuditLogs() {
  const [action, setAction] = useState(''); const [page, setPage] = useState(1);
  const list = useAsync(() => api.get('/admin/audit-logs', { action: action || undefined, page }), [action, page]);
  return (<>
    <PageHeader title="Audit log" subtitle="Security and administrative events, newest first." />
    <div className="mb-4 w-64"><Select aria-label="Action" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>{ACTIONS.map((a) => <option key={a} value={a}>{a || 'All actions'}</option>)}</Select></div>
    <Card><Async state={list}>{(d) => (<><Table rowKey="id" empty="No events" columns={[
      { key: 'created_at', header: 'When', render: (l) => fmtDateTime(l.created_at) }, { key: 'action', header: 'Action', render: (l) => <Badge tone={l.action.includes('FAIL') || l.action.includes('REJECT') || l.action.includes('SUSPEND') ? 'red' : 'teal'}>{l.action}</Badge> },
      { key: 'actor_name', header: 'Actor', render: (l) => l.actor_name || 'anonymous' }, { key: 'entity_type', header: 'Entity', render: (l) => `${l.entity_type}${l.entity_id ? ` #${l.entity_id}` : ''}` },
      { key: 'details', header: 'Details', className: 'max-w-xs truncate', render: (l) => (l.details ? JSON.stringify(l.details) : '') }, { key: 'ip_address', header: 'IP' }]} rows={d.items} />
      <div className="flex justify-center gap-3 py-4"><Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Newer</Button><Button size="sm" variant="secondary" disabled={d.items.length < d.limit} onClick={() => setPage(page + 1)}>Older</Button></div></>)}</Async></Card></>);
}
