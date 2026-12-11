import { Navigate, Route, Routes } from 'react-router-dom';
import { BarChart3, Building2, ClipboardList, Flag, GitBranch, LayoutDashboard, ListOrdered, Search, ShieldCheck, ScrollText, Ticket, User, Users as UsersIcon } from 'lucide-react';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import ProtectedRoute from './routes/ProtectedRoute';
import { OrgGate, OrgProvider } from './context/OrgContext';
import Home from './pages/Home';
import SearchPage from './pages/Search';
import BusinessDetails from './pages/BusinessDetails';
import { Login, Register, ForgotPassword, ResetPassword } from './pages/auth';
import NotFound from './pages/NotFound';
import Account from './pages/Account';
import CustomerDashboard from './pages/customer/CustomerDashboard';
import TokenTrack from './pages/customer/TokenTrack';
import Overview from './pages/business/Overview';
import Branches from './pages/business/Branches';
import QueuePage from './pages/business/QueuePage';
import StaffPage from './pages/business/StaffPage';
import BusinessProfile from './pages/business/BusinessProfile';
import StaffDashboard from './pages/business/StaffDashboard';
import AdminOverview from './pages/admin/AdminOverview';
import Verifications from './pages/admin/Verifications';
import { Users, Reports, AuditLogs } from './pages/admin/AdminTables';

const customerNav = [{ to: '/customer', label: 'My tokens', icon: Ticket, end: true }, { to: '/search', label: 'Find services', icon: Search }, { to: '/customer/account', label: 'Profile & settings', icon: User }];
const ownerNav = [{ to: '/owner', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/owner/profile', label: 'Business profile', icon: Building2 }, { to: '/owner/branches', label: 'Branches & services', icon: GitBranch }, { to: '/owner/queue', label: 'Queues', icon: ListOrdered }, { to: '/owner/staff', label: 'Staff', icon: UsersIcon }, { to: '/owner/account', label: 'Account', icon: User }];
const adminOrgNav = [{ to: '/org-admin', label: 'Overview', icon: BarChart3, end: true }, { to: '/org-admin/branches', label: 'Branches & services', icon: GitBranch }, { to: '/org-admin/queue', label: 'Queues', icon: ListOrdered }, { to: '/org-admin/staff', label: 'Staff', icon: UsersIcon }, { to: '/org-admin/account', label: 'Account', icon: User }];
const staffNav = [{ to: '/staff', label: 'Queue', icon: ClipboardList, end: true }, { to: '/staff/account', label: 'Account', icon: User }];
const superNav = [{ to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true }, { to: '/admin/verifications', label: 'Verifications', icon: ShieldCheck }, { to: '/admin/users', label: 'Users', icon: UsersIcon }, { to: '/admin/reports', label: 'Reports', icon: Flag }, { to: '/admin/audit', label: 'Audit log', icon: ScrollText }, { to: '/admin/account', label: 'Account', icon: User }];

const gate = (el) => <OrgGate>{el}</OrgGate>;
const Shell = ({ items, title, account }) => <OrgProvider><DashboardLayout items={items} title={title} accountPath={account} /></OrgProvider>;

export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="search" element={<SearchPage />} />
        <Route path="business/:id" element={<BusinessDetails />} />
        <Route path="login" element={<Login />} /><Route path="register" element={<Register />} />
        <Route path="forgot-password" element={<ForgotPassword />} /><Route path="reset-password" element={<ResetPassword />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      <Route element={<ProtectedRoute roles={['CUSTOMER']} />}>
        <Route element={<DashboardLayout items={customerNav} title="Customer" accountPath="/customer/account" />}>
          <Route path="customer" element={<CustomerDashboard />} /><Route path="customer/account" element={<Account />} /><Route path="tokens/:id" element={<TokenTrack />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['BUSINESS_OWNER']} />}>
        <Route path="owner" element={<Shell items={ownerNav} title="Business owner" account="/owner/account" />}>
          <Route index element={gate(<Overview />)} /><Route path="profile" element={<BusinessProfile />} /><Route path="branches" element={gate(<Branches />)} />
          <Route path="queue" element={gate(<QueuePage />)} /><Route path="staff" element={gate(<StaffPage />)} /><Route path="account" element={<Account />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['ORG_ADMIN']} />}>
        <Route path="org-admin" element={<Shell items={adminOrgNav} title="Organisation admin" account="/org-admin/account" />}>
          <Route index element={gate(<Overview />)} /><Route path="branches" element={gate(<Branches />)} /><Route path="queue" element={gate(<QueuePage />)} />
          <Route path="staff" element={gate(<StaffPage />)} /><Route path="account" element={<Account />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['COUNTER_STAFF']} />}>
        <Route path="staff" element={<Shell items={staffNav} title="Counter staff" account="/staff/account" />}>
          <Route index element={<StaffDashboard />} /><Route path="account" element={<Account />} />
        </Route>
      </Route>

      <Route element={<ProtectedRoute roles={['SUPER_ADMIN']} />}>
        <Route path="admin" element={<DashboardLayout items={superNav} title="Platform admin" accountPath="/admin/account" />}>
          <Route index element={<AdminOverview />} /><Route path="verifications" element={<Verifications />} /><Route path="users" element={<Users />} />
          <Route path="reports" element={<Reports />} /><Route path="audit" element={<AuditLogs />} /><Route path="account" element={<Account />} />
        </Route>
      </Route>
      <Route path="dashboard" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
