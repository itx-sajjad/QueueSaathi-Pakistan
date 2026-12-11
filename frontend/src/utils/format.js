export const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }) : '-');
export const fmtDateTime = (iso) => (iso ? new Date(iso).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' }) : '-');
export const fmtDate = (iso) => (iso ? new Date(`${String(iso).slice(0, 10)}T00:00:00`).toLocaleDateString('en-PK', { dateStyle: 'medium' }) : '-');
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const ROLE_LABEL = { CUSTOMER: 'Customer', BUSINESS_OWNER: 'Business Owner', COUNTER_STAFF: 'Counter Staff', ORG_ADMIN: 'Organisation Admin', SUPER_ADMIN: 'Platform Admin' };
export const ROLE_HOME = { CUSTOMER: '/customer', BUSINESS_OWNER: '/owner', ORG_ADMIN: '/org-admin', COUNTER_STAFF: '/staff', SUPER_ADMIN: '/admin' };
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
