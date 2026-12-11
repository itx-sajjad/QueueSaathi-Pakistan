import { useState } from 'react';
import api from '../../services/api';
import { useOrg } from '../../context/OrgContext';
import { useAsync } from '../../hooks/useAsync';
import QueueBoard from '../../components/QueueBoard';
import { Select } from '../../components/ui/Form';
import { PageHeader } from '../../components/ui/Layout';
import { Async, EmptyState } from '../../components/ui/Feedback';
import { OrgBar } from './shared';

export default function QueuePage() {
  const { org } = useOrg(); const [sel, setSel] = useState('');
  const b = useAsync(() => api.get(`/organisations/${org.id}/branches`), [org.id]);
  return (
    <>
      <OrgBar /><PageHeader title="Queue management" subtitle="Monitor and operate live queues for each branch." />
      <Async state={b} empty={<EmptyState title="No branches" message="Create a branch first." />}>
        {(list) => { const id = Number(sel) || list[0].id; return (<>
          <div className="mb-5 w-64"><Select aria-label="Branch" value={id} onChange={(e) => setSel(e.target.value)}>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></div>
          <QueueBoard key={id} branchId={id} canOperate />
        </>); }}
      </Async>
    </>
  );
}
