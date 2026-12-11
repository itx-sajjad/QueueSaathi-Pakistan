import { useState } from 'react';
import { Ticket, Clock, Timer, CheckCircle2, Users } from 'lucide-react';
import api from '../../services/api';
import { useOrg } from '../../context/OrgContext';
import { useAsync } from '../../hooks/useAsync';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import { Select } from '../../components/ui/Form';
import { BarChart, Card, CardHeader, PageHeader, StatCard } from '../../components/ui/Layout';
import { Async } from '../../components/ui/Feedback';
import { OrgBar } from './shared';

export default function Overview() {
  const { org } = useOrg();
  const [branchId, setBranchId] = useState('');
  const branches = useAsync(() => api.get(`/organisations/${org.id}/branches`), [org.id]);
  const a = useAsync(() => api.get(`/organisations/${org.id}/analytics`, branchId ? { branchId } : undefined), [org.id, branchId]);
  useLiveRefresh(['queue:updated'], a.refresh);
  const fmt = (v) => (v == null ? 'No data' : `${v} min`);
  return (
    <>
      <OrgBar />
      <PageHeader title="Overview & analytics" subtitle="Today's activity and the last 7 days, calculated from recorded token data."
        action={<div className="w-56"><Select aria-label="Branch filter" value={branchId} onChange={(e) => setBranchId(e.target.value)}><option value="">All branches</option>{(branches.data || []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></div>} />
      <Async state={a}>
        {(d) => (<div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Tokens today" value={d.todayTotal} icon={Ticket} />
            <StatCard label="Waiting now" value={d.todayByStatus.WAITING} icon={Users} tone="amber" hint={`${d.todayByStatus.CALLED + d.todayByStatus.SERVING} in progress`} />
            <StatCard label="Completed today" value={d.todayByStatus.COMPLETED} icon={CheckCircle2} tone="green" hint={`${d.todayByStatus.CANCELLED} cancelled · ${d.todayByStatus.NO_SHOW} no-show`} />
            <StatCard label="Avg wait (7d)" value={fmt(d.avgWaitMinutes7d)} icon={Clock} tone="blue" hint={`Avg service ${fmt(d.avgServiceMinutes7d)}`} />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><CardHeader title="Tokens per day (7 days)" /><div className="p-5"><BarChart data={d.daily} labelKey="date" valueKey="total" empty="No tokens in the last 7 days" /></div></Card>
            <Card><CardHeader title="Busy periods" subtitle="Bookings by hour of day (Pakistan time)" /><div className="p-5"><BarChart color="bg-amber-500" data={d.busyHours.map((h) => ({ ...h, label: `${String(h.hour).padStart(2, '0')}:00` }))} labelKey="label" valueKey="tokens" empty="Not enough data yet" /></div></Card>
            <Card className="lg:col-span-2"><CardHeader title="Tokens by service (7 days)" /><div className="p-5"><BarChart color="bg-brand-600" data={d.byService} labelKey="service" valueKey="total" empty="No bookings yet" /></div></Card>
          </div>
          <p className="flex items-center gap-2 text-xs text-slate-400"><Timer className="h-3 w-3" />{d.note}</p>
        </div>)}
      </Async>
    </>
  );
}
