import { useEffect, useState } from 'react';
import { Save, Plus, FileText } from 'lucide-react';
import api from '../../services/api';
import { useOrg } from '../../context/OrgContext';
import { useToast } from '../../context/ToastContext';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import { Checkbox, Input, Select, Textarea, fieldErrors } from '../../components/ui/Form';
import { Card, CardHeader, PageHeader } from '../../components/ui/Layout';
import { Alert } from '../../components/ui/Feedback';
import { Table } from '../../components/ui/Table';
import { fmtDate } from '../../utils/format';
import { OrgBar } from './shared';

const blank = { name: '', categoryId: '', description: '', phone: '', email: '', website: '', isGovernment: false };

export default function BusinessProfile() {
  const { org, reload, setOrgId } = useOrg(); const toast = useToast();
  const cats = useAsync(() => api.get('/categories'), []);
  const [f, setF] = useState(blank); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false); const [creating, setCreating] = useState(false);
  const docs = useAsync(() => (org ? api.get(`/organisations/${org.id}/documents`) : Promise.resolve([])), [org?.id]);
  const [doc, setDoc] = useState({ docType: '', title: '', reference: '' }); const [de, setDe] = useState({});
  const isNew = !org || creating;
  useEffect(() => { if (org && !creating) setF({ name: org.name, categoryId: org.categoryId, description: org.description || '', phone: org.phone || '', email: org.email || '', website: org.website || '', isGovernment: org.isGovernment }); else setF(blank); }, [org?.id, creating]); // eslint-disable-line
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const identityChanged = org && !creating && (f.name !== org.name || Number(f.categoryId) !== org.categoryId || f.isGovernment !== org.isGovernment);

  const save = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    const body = { ...f, categoryId: Number(f.categoryId) };
    try {
      if (isNew) { const o = await api.post('/organisations', body); await reload(); setOrgId(o.id); setCreating(false); toast.success('Submitted for verification. A platform admin will review it.'); }
      else { await api.put(`/organisations/${org.id}`, body); await reload(); toast.success(identityChanged || org.verificationStatus === 'REJECTED' ? 'Saved and re-submitted for verification' : 'Business profile updated'); }
    } catch (x) { setErrs(fieldErrors(x)); toast.error(x.message); } finally { setBusy(false); }
  };
  const addDoc = async (e) => { e.preventDefault(); setDe({});
    try { await api.post(`/organisations/${org.id}/documents`, doc); setDoc({ docType: '', title: '', reference: '' }); docs.refresh(); toast.success('Document reference added'); } catch (x) { setDe(fieldErrors(x)); toast.error(x.message); } };

  return (
    <>
      {org && <OrgBar />}
      <PageHeader title={isNew ? 'Register your business' : 'Business profile'} subtitle={isNew ? 'Submit your details. A platform admin verifies them before your listing goes public.' : 'Keep your public details accurate.'}
        action={org && !creating && <Button variant="secondary" icon={Plus} onClick={() => setCreating(true)}>Register another business</Button>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader title="Business details" />
          <form onSubmit={save} className="space-y-4 p-5">
            <Input label="Business name" value={f.name} onChange={set('name')} error={errs.name} required />
            <Select label="Category" value={f.categoryId} onChange={set('categoryId')} error={errs.categoryId} required><option value="">Select…</option>{(cats.data || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <Textarea label="Description" value={f.description} onChange={set('description')} error={errs.description} />
            <div className="grid gap-4 sm:grid-cols-2"><Input label="Phone" value={f.phone} onChange={set('phone')} error={errs.phone} /><Input label="Public email" type="email" value={f.email} onChange={set('email')} error={errs.email} /></div>
            <Input label="Website" value={f.website} onChange={set('website')} error={errs.website} placeholder="https://" />
            <Checkbox label="This is a government or public-sector type service" checked={f.isGovernment} onChange={set('isGovernment')} />
            {f.isGovernment && <Alert tone="warn">Your listing will carry a notice that QueueSaathi is not officially integrated with or endorsed by any government body.</Alert>}
            {identityChanged && org.verificationStatus === 'APPROVED' && <Alert tone="warn" title="Re-verification needed">Changing the name, category or government flag sends your business back to "pending" and hides it from public search until re-approved.</Alert>}
            <div className="flex gap-2"><Button type="submit" icon={Save} loading={busy}>{isNew ? 'Submit for verification' : 'Save changes'}</Button>{creating && <Button variant="secondary" onClick={() => setCreating(false)}>Cancel</Button>}</div>
          </form></Card>
        {org && !creating && <Card><CardHeader title="Verification documents" subtitle="References only - no files are uploaded in this version" />
          <div className="p-5"><Table rowKey="id" empty="No documents added" columns={[{ key: 'title', header: 'Document', render: (d) => <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-slate-400" />{d.title}</span> }, { key: 'created_at', header: 'Added', render: (d) => fmtDate(d.created_at) }]} rows={docs.data || []} />
            <form onSubmit={addDoc} className="mt-4 space-y-3 border-t border-slate-100 pt-4"><Input label="Type" value={doc.docType} onChange={(e) => setDoc({ ...doc, docType: e.target.value })} error={de.docType} placeholder="e.g. Business registration" /><Input label="Title" value={doc.title} onChange={(e) => setDoc({ ...doc, title: e.target.value })} error={de.title} /><Input label="Reference number / note" value={doc.reference} onChange={(e) => setDoc({ ...doc, reference: e.target.value })} error={de.reference} />
              <Button type="submit" size="sm" variant="secondary" icon={Plus}>Add reference</Button></form></div></Card>}
      </div>
    </>
  );
}
