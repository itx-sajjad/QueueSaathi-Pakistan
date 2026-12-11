import { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';
import { useAsync } from '../hooks/useAsync';
import { Async, EmptyState } from '../components/ui/Feedback';
import Button from '../components/ui/Button';
import { Building2 } from 'lucide-react';
import { useAuth } from './AuthContext';

const Ctx = createContext(null);
export const useOrg = () => useContext(Ctx);

/** Loads the businesses the current user belongs to and tracks the selected one. */
export function OrgProvider({ children }) {
  const orgs = useAsync(() => api.get('/organisations/mine'), []);
  const [orgId, setOrgId] = useState(() => Number(localStorage.getItem('qs_org')) || null);
  const list = orgs.data || [];
  const org = list.find((o) => o.id === orgId) || list[0] || null;
  useEffect(() => { if (org) localStorage.setItem('qs_org', String(org.id)); }, [org]);
  return (
    <Ctx.Provider value={{ orgs: list, org, setOrgId, reload: orgs.refresh }}>
      <Async state={orgs}>{() => children}</Async>
    </Ctx.Provider>
  );
}

/** Wrap pages that need a business; shows a call-to-action when the user has none yet. */
export function OrgGate({ children }) {
  const { org } = useOrg();
  const { user } = useAuth();
  if (org) return children;
  return (
    <EmptyState icon={Building2} title="No business yet"
      message={user.role === 'BUSINESS_OWNER' ? 'Register your business and submit it for verification to get started.' : 'Your account is not linked to a business.'}
      action={user.role === 'BUSINESS_OWNER' && <Button to="/owner/profile">Register your business</Button>} />
  );
}
