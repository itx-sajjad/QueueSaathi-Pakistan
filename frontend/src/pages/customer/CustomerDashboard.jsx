import { useState } from 'react';
import { Ticket, Search, History } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useAsync } from '../../hooks/useAsync';
import { useLiveRefresh } from '../../hooks/useLiveRefresh';
import Button from '../../components/ui/Button';
import Tabs from '../../components/ui/Tabs';
import { PageHeader, StatCard } from '../../components/ui/Layout';
import { Async, EmptyState } from '../../components/ui/Feedback';
import TokenCard from './TokenCard';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('active');
  const active = useAsync(() => api.get('/tokens/mine', { scope: 'active' }), []);
  const history = useAsync(() => api.get('/tokens/mine', { scope: 'history' }), []);
  useLiveRefresh(['token:updated', 'tokens:refresh'], () => { active.refresh(); history.refresh(); });
  const state = tab === 'active' ? active : history;
  return (
    <>
      <PageHeader title={`Hello, ${user.name.replace('[DEMO] ', '').split(' ')[0]}`} subtitle="Your current and previous token bookings." action={<Button to="/search" icon={Search}>Find services</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <StatCard label="Active tokens" value={active.data?.length} icon={Ticket} hint="Waiting, called or being served" />
        <StatCard label="Past bookings" value={history.data?.length} icon={History} tone="slate" hint="Completed, cancelled or no-show" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'active', label: 'Current tokens' }, { value: 'history', label: 'History' }]} />
      <Async state={state} empty={<EmptyState icon={Ticket} title={tab === 'active' ? 'No active tokens' : 'No past bookings yet'} message={tab === 'active' ? 'Find a nearby service that supports online booking and reserve your token.' : 'Completed and cancelled tokens will appear here.'} action={tab === 'active' && <Button to="/search">Find nearby services</Button>} />}>
        {(items) => <div className="space-y-3">{items.map((t) => <TokenCard key={t.id} t={t} />)}</div>}
      </Async>
    </>
  );
}
