import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, Home } from 'lucide-react';
import Logo from '../components/Logo';
import NotificationBell from '../components/NotificationBell';
import { Badge } from '../components/ui/Layout';
import { useAuth } from '../context/AuthContext';
import { useLiveStatus } from '../hooks/useLiveStatus';
import { ROLE_LABEL } from '../utils/format';

/** Generic role dashboard shell: sidebar (drawer on mobile) + top bar. `items` = [{to, label, icon, end}] */
export default function DashboardLayout({ items, title, accountPath, children }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const live = useLiveStatus();
  const nav = useNavigate();
  const cls = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-brand-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`;
  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-100 px-4 py-4"><Logo /></div>
      <p className="px-4 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</p>
      <nav className="flex-1 space-y-1 px-3" aria-label={title} onClick={() => setOpen(false)}>
        {items.map((i) => <NavLink key={i.to} to={i.to} end={i.end} className={cls}><i.icon className="h-4 w-4" />{i.label}</NavLink>)}
      </nav>
      <div className="space-y-1 border-t border-slate-100 p-3">
        <NavLink to="/" className={cls}><Home className="h-4 w-4" />Public site</NavLink>
        <button onClick={() => { logout(); nav('/'); }} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"><LogOut className="h-4 w-4" />Log out</button>
      </div>
    </div>
  );
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block"><div className="sticky top-0 h-screen">{sidebar}</div></aside>
      {open && <div className="fixed inset-0 z-50 flex lg:hidden"><div className="w-72 bg-white shadow-xl">{sidebar}</div><button className="flex-1 bg-slate-900/50" onClick={() => setOpen(false)} aria-label="Close menu" /></div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <button className="rounded-lg p-2 text-slate-700 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
          <div className="hidden items-center gap-2 text-sm text-slate-500 lg:flex">
            <span className={`h-2 w-2 rounded-full ${live ? 'bg-emerald-500' : 'bg-slate-300'}`} /> {live ? 'Live updates on' : 'Live updates connecting…'}
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <NavLink to={accountPath} className="flex items-center gap-2 text-sm" aria-label="Account settings">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-800">{user.name.replace('[DEMO] ', '').charAt(0)}</span>
              <span className="hidden sm:block"><span className="block max-w-40 truncate font-medium text-slate-800">{user.name}</span><Badge tone="teal">{ROLE_LABEL[user.role]}</Badge></span>
            </NavLink>
          </div>
        </header>
        <main className="mx-auto max-w-6xl p-4 sm:p-6">{children || <Outlet />}</main>
      </div>
    </div>
  );
}
