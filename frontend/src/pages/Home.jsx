import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, Ticket, ShieldCheck, Radio, Building2, HeartPulse, Landmark, Zap, Scissors, Smartphone, ClipboardList, BadgeCheck, Navigation, MousePointerClick, ListOrdered, Eye } from 'lucide-react';
import api from '../services/api';
import { useAsync } from '../hooks/useAsync';
import Button from '../components/ui/Button';
import { Select } from '../components/ui/Form';
import { Card, Badge } from '../components/ui/Layout';
import { Alert } from '../components/ui/Feedback';

const ICONS = { 'heart-pulse': HeartPulse, landmark: Landmark, 'building-2': Building2, zap: Zap, scissors: Scissors, smartphone: Smartphone };
const STEPS = [
  [ClipboardList, 'Register', 'Business submits its profile and services.'], [BadgeCheck, 'Verify', 'Platform admin reviews and approves the listing.'],
  [Navigation, 'Discover', 'Customers search by category and location.'], [MousePointerClick, 'Select', 'Choose a provider, branch and service.'],
  [ListOrdered, 'Book', 'Server checks hours, availability and queue rules.'], [Eye, 'Track', 'Watch your token status live while staff update the queue.'],
];

export default function Home() {
  const nav = useNavigate();
  const cats = useAsync(() => api.get('/categories'), []);
  const areas = useAsync(() => api.get('/areas'), []);
  const [area, setArea] = useState(''); const [category, setCategory] = useState(''); const [q, setQ] = useState('');
  const go = (e) => { e.preventDefault(); const p = new URLSearchParams(); if (q) p.set('q', q); if (category) p.set('category', category); if (area) p.set('areaId', area); nav(`/search?${p}`); };
  return (
    <>
      <section className="bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <Badge tone="teal" className="!bg-white/15 !text-white">Pakistan's nearby-services & token booking platform</Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-extrabold leading-tight sm:text-5xl">Find Nearby. <span className="text-amber-300">Book Your Token.</span> Save Your Time.</h1>
          <p className="mt-4 max-w-2xl text-lg text-brand-100">Discover verified clinics, banks and service centres near you, compare distance and availability, and skip the queue with an online token where supported.</p>
          <form onSubmit={go} className="mt-8 grid gap-3 rounded-2xl bg-white p-4 text-slate-800 shadow-xl sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] lg:items-end" aria-label="Search nearby services">
            <label className="block"><span className="mb-1 block text-sm font-medium text-slate-700">What do you need?</span>
              <span className="relative block"><Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Clinic, bank, bill payment…" className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" /></span></label>
            <Select label="Category" value={category} onChange={(e) => setCategory(e.target.value)}><option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</Select>
            <Select label="Area (optional)" value={area} onChange={(e) => setArea(e.target.value)}><option value="">Anywhere</option>{(areas.data || []).map((a) => <option key={a.id} value={a.id}>{a.name}, {a.city}</option>)}</Select>
            <Button type="submit" size="lg" icon={Search}>Search</Button>
          </form>
          <p className="mt-3 flex items-center gap-2 text-sm text-brand-100"><MapPin className="h-4 w-4" />Location is optional. You can use GPS on the search page or just pick an area.</p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold text-slate-900">Browse by category</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {(cats.data || []).map((c) => { const I = ICONS[c.icon] || Building2; return (
            <button key={c.id} onClick={() => nav(`/search?category=${c.slug}`)} className="group rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm transition hover:border-brand-600 hover:shadow-md">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 group-hover:bg-brand-700 group-hover:text-white"><I className="h-6 w-6" /></span>
              <span className="mt-3 block text-sm font-semibold text-slate-800">{c.name}</span></button>); })}
        </div>
      </section>

      <section className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="text-2xl font-bold text-slate-900">How QueueSaathi works</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STEPS.map(([I, t, d], i) => (<Card key={t} className="p-5"><div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 font-bold text-white">{i + 1}</span><I className="h-5 w-5 text-brand-700" /></div><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-600">{d}</p></Card>))}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-5 px-4 py-14 sm:px-6 md:grid-cols-3">
        {[[MapPin, 'Nearby search', 'GPS or manual city/area, radius filters and nearest-first sorting.'], [Ticket, 'Safe token booking', 'Unique queue numbers reserved inside a database transaction - no duplicates.'], [Radio, 'Live queue', 'See called and waiting status update in real time.'], [ShieldCheck, 'Verified profiles', 'A verified badge appears only after a platform admin approves a business.'], [Building2, 'Multi-branch', 'Businesses manage many branches, services and counters.'], [ClipboardList, 'Analytics', 'Daily tokens, average wait, service time and busy hours.']].map(([I, t, d]) => (
          <div key={t} className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700"><I className="h-5 w-5" /></span><div><h3 className="font-semibold text-slate-900">{t}</h3><p className="mt-1 text-sm text-slate-600">{d}</p></div></div>))}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14 sm:px-6">
        <Alert tone="info" title="Demo environment">Sample listings use clearly labelled demo data and are not real, verified businesses. Government-type listings are unofficial and are not integrated with NADRA or any government body.</Alert>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-900 p-8 text-white">
          <div><h2 className="text-xl font-bold">Run a service centre?</h2><p className="mt-1 text-brand-100">Register your business, get verified and manage branches, counters and queues.</p></div>
          <Button to="/register?role=BUSINESS_OWNER" variant="accent" size="lg">Register your business</Button>
        </div>
      </section>
    </>
  );
}
