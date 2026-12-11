import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn, UserPlus } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import { Input, fieldErrors } from '../components/ui/Form';
import { Alert } from '../components/ui/Feedback';
import { Card } from '../components/ui/Layout';
import { ROLE_HOME } from '../utils/format';

const Shell = ({ title, subtitle, children }) => (
  <div className="mx-auto flex max-w-md px-4 py-12 sm:py-16"><Card className="w-full p-6 sm:p-8"><h1 className="text-2xl font-bold text-slate-900">{title}</h1><p className="mt-1 text-sm text-slate-500">{subtitle}</p><div className="mt-6">{children}</div></Card></div>
);

export function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate(); const loc = useLocation(); const toast = useToast();
  const [f, setF] = useState({ email: '', password: '' }); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={loc.state?.from || ROLE_HOME[user.role]} replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const u = await login(f.email, f.password); toast.success(`Welcome back, ${u.name}`); nav(loc.state?.from || ROLE_HOME[u.role], { replace: true }); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const fe = fieldErrors(err);
  return (
    <Shell title="Log in" subtitle="Welcome back to QueueSaathi Pakistan.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err && !err.details && <Alert tone="error">{err.message}</Alert>}
        <Input label="Email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={fe.email} required />
        <Input label="Password" type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={fe.password} required />
        <Button type="submit" className="w-full" icon={LogIn} loading={busy}>Log in</Button>
      </form>
      <div className="mt-4 flex justify-between text-sm"><Link to="/forgot-password" className="text-brand-700 hover:underline">Forgot password?</Link><Link to="/register" className="text-brand-700 hover:underline">Create account</Link></div>
      <details className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><summary className="cursor-pointer font-medium">Demo accounts (password: Demo@12345)</summary>
        <ul className="mt-2 space-y-1">{[['customer@demo.queuesaathi.pk', 'Customer'], ['owner@demo.queuesaathi.pk', 'Business owner'], ['orgadmin@demo.queuesaathi.pk', 'Org admin'], ['staff@demo.queuesaathi.pk', 'Counter staff'], ['admin@demo.queuesaathi.pk', 'Platform admin']].map(([e, r]) => (
          <li key={e}><button type="button" className="text-left text-brand-700 hover:underline" onClick={() => setF({ email: e, password: 'Demo@12345' })}>{r}: {e}</button></li>))}</ul></details>
    </Shell>
  );
}

export function Register() {
  const { user, register } = useAuth();
  const [sp] = useSearchParams(); const nav = useNavigate(); const toast = useToast();
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: sp.get('role') === 'BUSINESS_OWNER' ? 'BUSINESS_OWNER' : 'CUSTOMER' });
  const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={ROLE_HOME[user.role]} replace />;
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { const u = await register({ ...f, phone: f.phone || undefined }); toast.success('Account created!'); nav(u.role === 'BUSINESS_OWNER' ? '/owner/profile' : '/customer', { replace: true }); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const fe = fieldErrors(err); const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Shell title="Create your account" subtitle="One account to find services and book tokens.">
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 text-sm font-medium" role="radiogroup" aria-label="Account type">
        {[['CUSTOMER', 'I am a customer'], ['BUSINESS_OWNER', 'I run a business']].map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={f.role === v} onClick={() => setF({ ...f, role: v })} className={`rounded-md py-2 ${f.role === v ? 'bg-white text-brand-800 shadow' : 'text-slate-500'}`}>{l}</button>))}
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {err && !err.details && <Alert tone="error">{err.message}</Alert>}
        <Input label="Full name" value={f.name} onChange={set('name')} error={fe.name} autoComplete="name" required />
        <Input label="Email" type="email" value={f.email} onChange={set('email')} error={fe.email} autoComplete="email" required />
        <Input label="Phone (optional)" value={f.phone} onChange={set('phone')} error={fe.phone} autoComplete="tel" placeholder="03XX-XXXXXXX" />
        <Input label="Password" type="password" value={f.password} onChange={set('password')} error={fe.password} hint="At least 8 characters with a letter and a number" autoComplete="new-password" required />
        <Button type="submit" className="w-full" icon={UserPlus} loading={busy}>Create account</Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="text-brand-700 hover:underline">Log in</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(''); const [res, setRes] = useState(null); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(null); try { setRes(await api.post('/auth/forgot-password', { email })); } catch (x) { setErr(x); } finally { setBusy(false); } };
  return (
    <Shell title="Reset your password" subtitle="Enter your account email.">
      {res ? (<div className="space-y-3"><Alert tone="success">{res.message}</Alert>
        {res.devResetToken ? <Alert tone="warn" title="Development mode">No email service is connected in this version, so the reset link is shown here: <Link className="font-medium underline" to={`/reset-password?token=${res.devResetToken}`}>Open reset page</Link></Alert> : <p className="text-sm text-slate-500">Check your email for the next steps.</p>}</div>)
        : (<form onSubmit={submit} className="space-y-4">{err && <Alert tone="error">{err.message}</Alert>}<Input label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /><Button type="submit" className="w-full" loading={busy}>Send reset link</Button></form>)}
      <p className="mt-4 text-center text-sm"><Link to="/login" className="text-brand-700 hover:underline">Back to log in</Link></p>
    </Shell>
  );
}

export function ResetPassword() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const toast = useToast();
  const [pw, setPw] = useState(''); const [err, setErr] = useState(null); const [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); setErr(null);
    try { await api.post('/auth/reset-password', { token: sp.get('token') || '', newPassword: pw }); toast.success('Password updated. Please log in.'); nav('/login'); } catch (x) { setErr(x); } finally { setBusy(false); } };
  const fe = fieldErrors(err);
  return (
    <Shell title="Choose a new password" subtitle="Reset links expire after 30 minutes.">
      <form onSubmit={submit} className="space-y-4">{err && !err.details && <Alert tone="error">{err.message}</Alert>}
        <Input label="New password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} error={fe.newPassword || fe.token} hint="At least 8 characters with a letter and a number" required /><Button type="submit" className="w-full" loading={busy}>Update password</Button></form>
    </Shell>
  );
}
