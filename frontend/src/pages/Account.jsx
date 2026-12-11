import { useState } from 'react';
import { Save, KeyRound } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import { Input, fieldErrors } from '../components/ui/Form';
import { Card, CardHeader, PageHeader, Badge } from '../components/ui/Layout';
import { ROLE_LABEL } from '../utils/format';

export default function Account() {
  const { user, setUser } = useAuth(); const toast = useToast();
  const [p, setP] = useState({ name: user.name, phone: user.phone || '' }); const [pe, setPe] = useState({}); const [pb, setPb] = useState(false);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' }); const [we, setWe] = useState({}); const [wb, setWb] = useState(false);
  const saveProfile = async (e) => { e.preventDefault(); setPb(true); setPe({}); try { setUser(await api.put('/users/me', p)); toast.success('Profile updated'); } catch (x) { setPe(fieldErrors(x)); toast.error(x.message); } finally { setPb(false); } };
  const savePw = async (e) => { e.preventDefault(); setWb(true); setWe({}); try { await api.put('/users/me/password', pw); toast.success('Password changed'); setPw({ currentPassword: '', newPassword: '' }); } catch (x) { setWe({ ...fieldErrors(x), ...(x.code === 'WRONG_PASSWORD' ? { currentPassword: x.message } : {}) }); toast.error(x.message); } finally { setWb(false); } };
  return (
    <>
      <PageHeader title="Profile & settings" subtitle="Manage your personal details and password." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader title="Personal details" action={<Badge tone="teal">{ROLE_LABEL[user.role]}</Badge>} />
          <form onSubmit={saveProfile} className="space-y-4 p-5">
            <Input label="Email" value={user.email} disabled hint="Email cannot be changed" />
            <Input label="Full name" value={p.name} onChange={(e) => setP({ ...p, name: e.target.value })} error={pe.name} required />
            <Input label="Phone" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} error={pe.phone} />
            <Button type="submit" icon={Save} loading={pb}>Save changes</Button></form></Card>
        <Card><CardHeader title="Change password" />
          <form onSubmit={savePw} className="space-y-4 p-5">
            <Input label="Current password" type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} error={we.currentPassword} required />
            <Input label="New password" type="password" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} error={we.newPassword} hint="At least 8 characters with a letter and a number" required />
            <Button type="submit" icon={KeyRound} loading={wb}>Update password</Button></form></Card>
      </div>
    </>
  );
}
