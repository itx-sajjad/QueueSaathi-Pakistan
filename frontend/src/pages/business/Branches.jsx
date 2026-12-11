import { useEffect, useState } from 'react';
import { Plus, Pencil, MapPin, Save, LocateFixed } from 'lucide-react';
import api from '../../services/api';
import { useOrg } from '../../context/OrgContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Tabs from '../../components/ui/Tabs';
import { Checkbox, Input, Textarea, fieldErrors } from '../../components/ui/Form';
import { Badge, Card, CardHeader, PageHeader } from '../../components/ui/Layout';
import { Alert, Async, EmptyState } from '../../components/ui/Feedback';
import { DAYS } from '../../utils/format';
import { OrgBar, needsApproval } from './shared';

const blankBranch = { name: '', city: 'Karachi', area: '', address: '', phone: '', latitude: '', longitude: '', onlineBookingEnabled: true, isActive: true };

function BranchModal({ open, onClose, orgId, branch, onSaved }) {
  const toast = useToast(); const [f, setF] = useState(blankBranch); const [e, setE] = useState({}); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setE({}); setF(branch ? { ...branch, phone: branch.phone || '', latitude: branch.latitude ?? '', longitude: branch.longitude ?? '' } : blankBranch); } }, [open, branch]);
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value });
  const gps = () => navigator.geolocation?.getCurrentPosition((p) => setF((x) => ({ ...x, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) })), () => toast.error('Could not read your location'));
  const save = async (ev) => {
    ev.preventDefault(); setBusy(true); setE({});
    const body = { ...f, latitude: f.latitude === '' ? null : Number(f.latitude), longitude: f.longitude === '' ? null : Number(f.longitude) };
    try { branch ? await api.put(`/branches/${branch.id}`, body) : await api.post(`/organisations/${orgId}/branches`, body); toast.success('Branch saved'); onSaved(); onClose(); }
    catch (x) { setE(fieldErrors(x)); toast.error(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal wide open={open} onClose={onClose} title={branch ? 'Edit branch' : 'Add branch'} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Save} loading={busy} onClick={save}>Save branch</Button></>}>
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <Input label="Branch name" value={f.name} onChange={set('name')} error={e.name} required />
        <Input label="Phone" value={f.phone} onChange={set('phone')} error={e.phone} />
        <Input label="City" value={f.city} onChange={set('city')} error={e.city} required /><Input label="Area" value={f.area} onChange={set('area')} error={e.area} placeholder="e.g. Gulshan-e-Iqbal" required />
        <div className="sm:col-span-2"><Textarea label="Address" value={f.address} onChange={set('address')} error={e.address} /></div>
        <Input label="Latitude" value={f.latitude} onChange={set('latitude')} error={e.latitude} placeholder="24.8607" /><Input label="Longitude" value={f.longitude} onChange={set('longitude')} error={e.longitude} placeholder="67.0011" />
        <div className="sm:col-span-2"><Button type="button" size="sm" variant="secondary" icon={LocateFixed} onClick={gps}>Use my current location</Button><p className="mt-1 text-xs text-slate-500">Coordinates power "nearby" search. Without them the branch is listed but cannot be distance-sorted.</p></div>
        <Checkbox label="Online token booking enabled" checked={f.onlineBookingEnabled} onChange={set('onlineBookingEnabled')} /><Checkbox label="Branch active (visible publicly)" checked={f.isActive} onChange={set('isActive')} />
      </form>
    </Modal>
  );
}

function HoursTab({ branch }) {
  const toast = useToast(); const h = useAsync(() => api.get(`/branches/${branch.id}/hours`), [branch.id]);
  const [rows, setRows] = useState([]); const [busy, setBusy] = useState(false);
  useEffect(() => { if (h.data) setRows(Array.from({ length: 7 }, (_, d) => h.data.find((x) => x.dayOfWeek === d) || { dayOfWeek: d, isClosed: true, opensAt: '', closesAt: '' })); }, [h.data]);
  const upd = (d, patch) => setRows((r) => r.map((x) => (x.dayOfWeek === d ? { ...x, ...patch } : x)));
  const save = async () => { setBusy(true); try { await api.put(`/branches/${branch.id}/hours`, { hours: rows.map((r) => ({ dayOfWeek: r.dayOfWeek, isClosed: r.isClosed, opensAt: r.isClosed ? null : r.opensAt, closesAt: r.isClosed ? null : r.closesAt })) }); toast.success('Opening hours saved'); h.refresh(); } catch (x) { toast.error(x.details?.[0]?.message || x.message); } finally { setBusy(false); } };
  return (<Async state={h}>{() => (<div className="space-y-2">
    {rows.map((r) => (<div key={r.dayOfWeek} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-3 py-2">
      <span className="w-24 text-sm font-medium">{DAYS[r.dayOfWeek]}</span><Checkbox label="Closed" checked={r.isClosed} onChange={(e) => upd(r.dayOfWeek, { isClosed: e.target.checked })} />
      {!r.isClosed && <><input type="time" aria-label={`${DAYS[r.dayOfWeek]} opens`} value={r.opensAt || ''} onChange={(e) => upd(r.dayOfWeek, { opensAt: e.target.value })} className="rounded border border-slate-300 px-2 py-1 text-sm" /><span>to</span><input type="time" aria-label={`${DAYS[r.dayOfWeek]} closes`} value={r.closesAt || ''} onChange={(e) => upd(r.dayOfWeek, { closesAt: e.target.value })} className="rounded border border-slate-300 px-2 py-1 text-sm" /></>}
    </div>))}
    <Button icon={Save} loading={busy} onClick={save}>Save hours</Button></div>)}</Async>);
}

function ServicesTab({ branch, canAdd }) {
  const toast = useToast(); const s = useAsync(() => api.get(`/branches/${branch.id}/services`), [branch.id]);
  const [edit, setEdit] = useState(null); const [f, setF] = useState({}); const [e, setE] = useState({}); const [busy, setBusy] = useState(false);
  const open = (svc) => { setEdit(svc || {}); setE({}); setF(svc ? { ...svc, description: svc.description || '', avgServiceMinutes: svc.avgServiceMinutes ?? '' } : { name: '', description: '', codePrefix: 'T', avgServiceMinutes: '', maxTokensPerDay: 100, onlineBookingEnabled: true, isActive: true }); };
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.type === 'checkbox' ? ev.target.checked : ev.target.value });
  const save = async (ev) => { ev.preventDefault(); setBusy(true); setE({});
    const body = { ...f, avgServiceMinutes: f.avgServiceMinutes === '' ? null : Number(f.avgServiceMinutes), maxTokensPerDay: Number(f.maxTokensPerDay) };
    try { f.id ? await api.put(`/services/${f.id}`, body) : await api.post(`/branches/${branch.id}/services`, body); toast.success('Service saved'); setEdit(null); s.refresh(); } catch (x) { setE(fieldErrors(x)); toast.error(x.message); } finally { setBusy(false); } };
  return (<>
    <div className="mb-3 flex justify-end"><Button size="sm" icon={Plus} disabled={!canAdd} onClick={() => open()}>Add service</Button></div>
    <Async state={s} empty={<EmptyState title="No services yet" message="Add the services customers can take a token for." />}>
      {(list) => <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">{list.map((x) => (<li key={x.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <div><p className="font-medium">{x.name} <Badge>{x.codePrefix}</Badge> {!x.isActive && <Badge tone="red">inactive</Badge>}</p><p className="text-xs text-slate-500">Max {x.maxTokensPerDay}/day · {x.avgServiceMinutes ? `${x.avgServiceMinutes} min avg` : 'no average set'} · {x.onlineBookingEnabled ? 'online booking on' : 'online booking off'}</p></div>
        <Button size="sm" variant="secondary" icon={Pencil} onClick={() => open(x)}>Edit</Button></li>))}</ul>}
    </Async>
    <Modal open={!!edit} onClose={() => setEdit(null)} title={f.id ? 'Edit service' : 'Add service'} footer={<><Button variant="secondary" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
      <form onSubmit={save} className="space-y-4"><Input label="Service name" value={f.name || ''} onChange={set('name')} error={e.name} required /><Input label="Description" value={f.description || ''} onChange={set('description')} error={e.description} />
        <div className="grid grid-cols-3 gap-3"><Input label="Token prefix" value={f.codePrefix || ''} onChange={set('codePrefix')} error={e.codePrefix} hint="1-4 letters" /><Input label="Avg minutes" type="number" value={f.avgServiceMinutes ?? ''} onChange={set('avgServiceMinutes')} error={e.avgServiceMinutes} hint="Optional" /><Input label="Max / day" type="number" value={f.maxTokensPerDay ?? ''} onChange={set('maxTokensPerDay')} error={e.maxTokensPerDay} /></div>
        <Checkbox label="Online booking enabled" checked={!!f.onlineBookingEnabled} onChange={set('onlineBookingEnabled')} /><Checkbox label="Service active" checked={!!f.isActive} onChange={set('isActive')} /></form>
    </Modal></>);
}

function CountersTab({ branch, canAdd }) {
  const toast = useToast(); const c = useAsync(() => api.get(`/branches/${branch.id}/counters`), [branch.id]); const [name, setName] = useState('');
  const add = async (e) => { e.preventDefault(); try { await api.post(`/branches/${branch.id}/counters`, { name }); setName(''); c.refresh(); toast.success('Counter added'); } catch (x) { toast.error(x.details?.[0]?.message || x.message); } };
  const toggle = async (x) => { try { await api.put(`/counters/${x.id}`, { name: x.name, isActive: !x.isActive }); c.refresh(); } catch (e) { toast.error(e.message); } };
  return (<>
    <form onSubmit={add} className="mb-4 flex items-end gap-2"><div className="flex-1"><Input label="New counter name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Counter 3" required /></div><Button type="submit" icon={Plus} disabled={!canAdd}>Add</Button></form>
    <Async state={c} empty={<EmptyState title="No counters" message="Customers can only book when at least one counter is active." />}>
      {(list) => <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">{list.map((x) => (<li key={x.id} className="flex items-center justify-between px-4 py-3"><span className="font-medium">{x.name} {!x.isActive && <Badge tone="red">inactive</Badge>}</span><Button size="sm" variant="secondary" onClick={() => toggle(x)}>{x.isActive ? 'Deactivate' : 'Activate'}</Button></li>))}</ul>}
    </Async></>);
}

export default function Branches() {
  const { org } = useOrg(); const b = useAsync(() => api.get(`/organisations/${org.id}/branches`), [org.id]);
  const [sel, setSel] = useState(null); const [tab, setTab] = useState('services'); const [modal, setModal] = useState(null);
  const approved = !needsApproval(org);
  const list = b.data || []; const current = list.find((x) => x.id === sel) || list[0];
  return (
    <>
      <OrgBar />
      <PageHeader title="Branches, services & counters" subtitle="Configure where and how customers can get tokens." action={<Button icon={Plus} disabled={!approved} onClick={() => setModal({})}>Add branch</Button>} />
      {!approved && <Alert tone="warn" className="mb-4">Branches, services and counters can be created once your business is approved.</Alert>}
      <Async state={b} empty={<EmptyState icon={MapPin} title="No branches yet" message={approved ? 'Add your first branch to start publishing services.' : 'You can add branches after approval.'} />}>
        {() => (<div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-2">{list.map((x) => (<button key={x.id} onClick={() => setSel(x.id)} className={`w-full rounded-xl border p-3 text-left ${current?.id === x.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}>
            <p className="font-medium text-slate-900">{x.name}</p><p className="text-xs text-slate-500">{x.area}, {x.city}</p><div className="mt-1 flex gap-1">{!x.isActive && <Badge tone="red">inactive</Badge>}{x.latitude == null && <Badge tone="amber">no coordinates</Badge>}{!x.onlineBookingEnabled && <Badge>booking off</Badge>}</div></button>))}</div>
          {current && <Card><CardHeader title={current.name} subtitle={current.address} action={<Button size="sm" variant="secondary" icon={Pencil} onClick={() => setModal(current)}>Edit branch</Button>} />
            <div className="p-5"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'services', label: 'Services' }, { value: 'counters', label: 'Counters' }, { value: 'hours', label: 'Opening hours' }]} />
              {tab === 'services' && <ServicesTab key={current.id} branch={current} canAdd={approved} />}{tab === 'counters' && <CountersTab key={current.id} branch={current} canAdd={approved} />}{tab === 'hours' && <HoursTab key={current.id} branch={current} />}</div></Card>}
        </div>)}
      </Async>
      <BranchModal open={!!modal} onClose={() => setModal(null)} orgId={org.id} branch={modal?.id ? modal : null} onSaved={b.refresh} />
    </>
  );
}
