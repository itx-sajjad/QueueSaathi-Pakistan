import { Building2, Clock, Flag, Ticket, Users } from 'lucide-react';
import api from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import Button from '../../components/ui/Button';
import { BarChart, Card, CardHeader, PageHeader, StatCard } from '../../components/ui/Layout';
import { Alert, Async } from '../../components/ui/Feedback';

export default function AdminOverview() {
  const a = useAsync(() => api.get('/admin/analytics'), []);
  return (
    <>
      <PageHeader title="Platform overview" subtitle="Activity across all businesses." />
      <Async state={a}>{(d) => { const pending = d.organisationsByStatus.PENDING || 0; return (<div className="space-y-6">
        {pending > 0 && <Alert tone="warn" title={`${pending} business${pending > 1 ? 'es' : ''} waiting for review`}><Button to="/admin/verifications" size="sm" variant="secondary" className="mt-2">Review now</Button></Alert>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Users" value={Object.values(d.usersByRole).reduce((x, y) => x + y, 0)} icon={Users} hint={`${d.usersByRole.CUSTOMER || 0} customers`} />
          <StatCard label="Approved businesses" value={d.organisationsByStatus.APPROVED || 0} icon={Building2} tone="green" />
          <StatCard label="Pending review" value={pending} icon={Clock} tone="amber" />
          <StatCard label="Tokens today" value={d.tokensToday} icon={Ticket} tone="blue" hint={`${d.openReports} open report${d.openReports === 1 ? '' : 's'}`} />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Card><CardHeader title="Tokens per day (7 days)" /><div className="p-5"><BarChart data={d.tokensDaily} labelKey="date" valueKey="tokens" empty="No tokens in the last 7 days" /></div></Card>
          <Card><CardHeader title="Busiest businesses (7 days)" /><div className="p-5"><BarChart color="bg-amber-500" data={d.topBusinesses} labelKey="name" valueKey="tokens" /></div></Card>
        </div>
        <p className="flex items-center gap-2 text-xs text-slate-400"><Flag className="h-3 w-3" />Figures come directly from the database.</p>
      </div>); }}</Async>
    </>
  );
}
