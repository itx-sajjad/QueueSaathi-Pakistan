import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, SearchX, Info } from 'lucide-react';
import api from '../services/api';
import { useAsync } from '../hooks/useAsync';
import BusinessCard from '../components/BusinessCard';
import LocationPicker from '../components/LocationPicker';
import Button from '../components/ui/Button';
import { Input, Select } from '../components/ui/Form';
import { Card } from '../components/ui/Layout';
import { Alert, EmptyState, ErrorState, PageLoader } from '../components/ui/Feedback';
import { Pagination } from '../components/ui/Table';

export default function SearchPage() {
  const [sp, setSp] = useSearchParams();
  const get = (k, d = '') => sp.get(k) ?? d;
  const [q, setQ] = useState(get('q'));
  useEffect(() => setQ(get('q')), [sp.get('q')]); // eslint-disable-line
  const cats = useAsync(() => api.get('/categories'), []);
  const areas = useAsync(() => api.get('/areas'), []);
  const params = { q: get('q'), category: get('category'), areaId: get('areaId'), lat: get('lat'), lng: get('lng'), radiusKm: get('radiusKm', '10'), page: get('page', '1') };
  const results = useAsync(() => api.get('/search/businesses', Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ''))), [sp.toString()]);
  const set = (patch) => { const n = new URLSearchParams(sp); Object.entries(patch).forEach(([k, v]) => (v === '' || v == null ? n.delete(k) : n.set(k, v))); if (!('page' in patch)) n.delete('page'); setSp(n); };
  const hasLocation = !!(params.areaId || params.lat);
  const d = results.data;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-slate-900">Find nearby services</h1>
      <Card className="mt-5 space-y-5 p-5">
        <form onSubmit={(e) => { e.preventDefault(); set({ q }); }} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <Input label="Search by name or service" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. clinic, cash deposit, bill" />
          <Button type="submit" icon={SearchIcon}>Search</Button>
        </form>
        <LocationPicker areas={areas.data || []} value={{ areaId: params.areaId, lat: params.lat, lng: params.lng }} onChange={set} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Category" value={params.category} onChange={(e) => set({ category: e.target.value })}><option value="">All categories</option>{(cats.data || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</Select>
          <Select label="Radius" value={params.radiusKm} onChange={(e) => set({ radiusKm: e.target.value })} disabled={!hasLocation} hint={hasLocation ? undefined : 'Pick a location to filter by radius'}>
            {[1, 2, 5, 10, 25, 50].map((r) => <option key={r} value={r}>{r} km</option>)}</Select>
        </div>
      </Card>
      <div className="mt-6">
        {results.loading && !d ? <PageLoader label="Searching…" /> : results.error ? <ErrorState error={results.error} onRetry={results.reload} /> : (<>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-slate-600" aria-live="polite">{d.total} result{d.total === 1 ? '' : 's'}{d.searchCentre ? ` within ${d.searchCentre.radiusKm} km` : ''}{d.searchCentre ? ' · nearest first' : ''}</p>
          </div>
          {d.notice && <Alert tone="info" className="mb-4"><span className="flex items-center gap-1"><Info className="h-3.5 w-3.5" />{d.notice}</span></Alert>}
          {d.items.length === 0 ? <EmptyState icon={SearchX} title="No services found" message="Try a larger radius, another category or a different area. Only approved, active businesses are listed." action={<Button variant="secondary" onClick={() => setSp({})}>Clear filters</Button>} />
            : <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{d.items.map((b) => <BusinessCard key={b.branchId} b={b} />)}</div>}
          <Pagination page={d.page} totalPages={d.totalPages} onPage={(p) => set({ page: String(p) })} />
        </>)}
      </div>
    </div>
  );
}
