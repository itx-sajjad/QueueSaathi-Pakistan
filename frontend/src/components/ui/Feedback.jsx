import { AlertTriangle, Inbox, Loader2, RefreshCw, Info, CheckCircle2 } from 'lucide-react';
import Button from './Button';

export const Spinner = ({ className = '' }) => <Loader2 className={`animate-spin text-brand-700 ${className}`} aria-label="Loading" />;
export const PageLoader = ({ label = 'Loading…' }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-20 text-slate-500" role="status"><Spinner className="h-8 w-8" /><p className="text-sm">{label}</p></div>
);
export function EmptyState({ title, message, action, icon: Icon = Inbox }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <Icon className="mb-3 h-10 w-10 text-slate-300" /><h3 className="font-semibold text-slate-700">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-slate-500">{message}</p>}{action && <div className="mt-4">{action}</div>}
    </div>
  );
}
export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center" role="alert">
      <AlertTriangle className="mb-3 h-9 w-9 text-red-500" /><h3 className="font-semibold text-red-800">Something went wrong</h3>
      <p className="mt-1 max-w-md text-sm text-red-700">{error?.message || 'Please try again.'}</p>
      {onRetry && <Button variant="secondary" size="sm" icon={RefreshCw} className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
const tones = { info: 'border-sky-200 bg-sky-50 text-sky-900', warn: 'border-amber-200 bg-amber-50 text-amber-900', success: 'border-emerald-200 bg-emerald-50 text-emerald-900', error: 'border-red-200 bg-red-50 text-red-800' };
export function Alert({ tone = 'info', title, children, className = '' }) {
  const I = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  return (
    <div className={`flex gap-3 rounded-lg border p-3 text-sm ${tones[tone]} ${className}`} role={tone === 'error' ? 'alert' : 'note'}>
      <I className="mt-0.5 h-4 w-4 shrink-0" /><div>{title && <p className="font-semibold">{title}</p>}<div>{children}</div></div>
    </div>
  );
}
/** Renders data states for a useAsync() result. */
export function Async({ state, children, empty }) {
  if (state.loading && !state.data) return <PageLoader />;
  if (state.error) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (empty && (!state.data || (Array.isArray(state.data) && !state.data.length))) return empty;
  return children(state.data);
}
