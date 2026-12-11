import { Link } from 'react-router-dom';
import { Clock, ShieldCheck, ShieldX } from 'lucide-react';
import { useOrg } from '../../context/OrgContext';
import { Alert } from '../../components/ui/Feedback';
import { Select } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Layout';

export function OrgBar() {
  const { orgs, org, setOrgId } = useOrg();
  if (!org) return null;
  const tone = { PENDING: 'amber', APPROVED: 'green', REJECTED: 'red' }[org.verificationStatus];
  return (
    <div className="mb-6 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {orgs.length > 1 ? <div className="w-72"><Select aria-label="Business" value={org.id} onChange={(e) => setOrgId(Number(e.target.value))}>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></div> : <p className="font-semibold text-slate-900">{org.name}</p>}
        <Badge tone={tone}>{org.verificationStatus === 'APPROVED' ? <ShieldCheck className="h-3 w-3" /> : org.verificationStatus === 'REJECTED' ? <ShieldX className="h-3 w-3" /> : <Clock className="h-3 w-3" />}{org.verificationStatus === 'APPROVED' ? 'Verified' : org.verificationStatus === 'PENDING' ? 'Pending verification' : 'Rejected'}</Badge>
        {org.isDemo && <Badge>Demo data</Badge>}
      </div>
      {org.verificationStatus === 'PENDING' && <Alert tone="warn" title="Awaiting platform review">Your business is not shown publicly and no verified badge is displayed until a platform admin approves it. Branches and services can be added after approval.</Alert>}
      {org.verificationStatus === 'REJECTED' && <Alert tone="error" title="Not approved">{org.rejectionReason || 'The platform admin rejected this submission.'} {org.memberRole === 'OWNER' && <>Update your details in <Link className="underline" to="/owner/profile">Business profile</Link> to resubmit.</>}</Alert>}
    </div>
  );
}
export const needsApproval = (org) => org.verificationStatus !== 'APPROVED';
