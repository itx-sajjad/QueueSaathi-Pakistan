import { useOrg } from '../../context/OrgContext';
import QueueBoard from '../../components/QueueBoard';
import { PageHeader } from '../../components/ui/Layout';
import { Alert, EmptyState } from '../../components/ui/Feedback';
import { Ticket } from 'lucide-react';

/** Counter staff dashboard: queue for their assigned branch only (also enforced by the API). */
export default function StaffDashboard() {
  const { org } = useOrg();
  if (!org) return <EmptyState icon={Ticket} title="No assignment" message="Your account is not assigned to a branch yet. Ask your organisation admin." />;
  if (!org.memberBranchId) return <EmptyState icon={Ticket} title="No branch assigned" message="Ask your organisation admin to assign you to a branch." />;
  return (
    <>
      <PageHeader title="Counter dashboard" subtitle={org.name} />
      {org.verificationStatus !== 'APPROVED' && <Alert tone="warn" className="mb-4">This business is not currently approved.</Alert>}
      <QueueBoard key={org.memberBranchId} branchId={org.memberBranchId} canOperate defaultCounterId={org.memberCounterId} />
    </>
  );
}
