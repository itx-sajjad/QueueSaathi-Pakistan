const tone = {
  slate: 'bg-slate-100 text-slate-700', green: 'bg-emerald-100 text-emerald-800', red: 'bg-red-100 text-red-800', amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-sky-100 text-sky-800', purple: 'bg-violet-100 text-violet-800', teal: 'bg-brand-100 text-brand-800',
};
export const Badge = ({ tone: t = 'slate', children, className = '' }) => <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${tone[t]} ${className}`}>{children}</span>;

const STATUS = {
  WAITING: ['amber', 'Waiting'], CALLED: ['blue', 'Called'], SERVING: ['purple', 'Serving'], COMPLETED: ['green', 'Completed'], CANCELLED: ['slate', 'Cancelled'], NO_SHOW: ['red', 'No-show'],
  PENDING: ['amber', 'Pending review'], APPROVED: ['green', 'Approved'], REJECTED: ['red', 'Rejected'],
  ACTIVE: ['green', 'Active'], SUSPENDED: ['red', 'Suspended'], OPEN: ['amber', 'Open'], RESOLVED: ['green', 'Resolved'], DISMISSED: ['slate', 'Dismissed'],
};
export const StatusBadge = ({ status }) => { const [t, label] = STATUS[status] || ['slate', status]; return <Badge tone={t}>{label}</Badge>; };

export const Card = ({ className = '', children, ...p }) => <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`} {...p}>{children}</section>;
export const CardHeader = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
    <div><h2 className="font-semibold text-slate-900">{title}</h2>{subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}</div>{action}
  </div>
);
export const PageHeader = ({ title, subtitle, action }) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-2xl font-bold text-slate-900">{title}</h1>{subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}</div>{action}
  </div>
);
export const StatCard = ({ label, value, hint, icon: Icon, tone: t = 'teal' }) => (
  <Card className="p-5">
    <div className="flex items-center justify-between"><p className="text-sm text-slate-500">{label}</p>{Icon && <span className={`rounded-lg p-2 ${tone[t]}`}><Icon className="h-4 w-4" /></span>}</div>
    <p className="mt-2 text-3xl font-bold text-slate-900">{value ?? '-'}</p>{hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
  </Card>
);
export function BarChart({ data, labelKey, valueKey, color = 'bg-brand-600', empty = 'No data yet' }) {
  const max = Math.max(1, ...data.map((d) => d[valueKey]));
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="space-y-2" aria-label="Bar chart">
      {data.map((d) => (
        <li key={d[labelKey]} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 truncate text-slate-600" title={String(d[labelKey])}>{d[labelKey]}</span>
          <div className="h-5 flex-1 overflow-hidden rounded bg-slate-100"><div className={`h-full rounded ${color}`} style={{ width: `${(d[valueKey] / max) * 100}%` }} /></div>
          <span className="w-8 text-right font-medium text-slate-700">{d[valueKey]}</span>
        </li>
      ))}
    </ul>
  );
}
