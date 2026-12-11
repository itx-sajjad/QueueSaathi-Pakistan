import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import Logo from '../components/Logo';
import Button from '../components/ui/Button';
import NotificationBell from '../components/NotificationBell';
import { useAuth } from '../context/AuthContext';
import { ROLE_HOME } from '../utils/format';

export default function PublicLayout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100'}`;
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            <NavLink to="/" end className={link}>Home</NavLink><NavLink to="/search" className={link}>Find services</NavLink>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {user ? (<>
              <NotificationBell />
              <Button to={ROLE_HOME[user.role]} variant="secondary" size="sm" icon={LayoutDashboard}>Dashboard</Button>
              <Button variant="ghost" size="sm" icon={LogOut} onClick={() => { logout(); nav('/'); }}>Log out</Button>
            </>) : (<><Button to="/login" variant="ghost" size="sm">Log in</Button><Button to="/register" size="sm">Sign up</Button></>)}
          </div>
          <button className="rounded-lg p-2 text-slate-700 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Toggle menu" aria-expanded={open}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="space-y-1 border-t border-slate-100 px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
            <NavLink to="/" end className={link}>Home</NavLink><NavLink to="/search" className={link}>Find services</NavLink>
            {user ? (<><Link to={ROLE_HOME[user.role]} className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600">Dashboard</Link>
              <button className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-600" onClick={() => { logout(); nav('/'); }}>Log out</button></>)
              : (<><Link to="/login" className="block rounded-lg px-3 py-2 text-sm font-medium text-slate-600">Log in</Link><Link to="/register" className="block rounded-lg px-3 py-2 text-sm font-medium text-brand-700">Sign up</Link></>)}
          </div>
        )}
      </header>
      <main className="flex-1"><Outlet /></main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 text-sm text-slate-500 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4"><Logo /><p className="italic">Find Nearby. Book Your Token. Save Your Time.</p></div>
          <p className="mt-4 text-xs">Government-type listings on QueueSaathi are labelled accurately and do not imply official endorsement or integration with NADRA or any government body unless explicitly stated. Distances shown are approximate straight-line distances. University course project - sample listings are demo data.</p>
        </div>
      </footer>
    </div>
  );
}
