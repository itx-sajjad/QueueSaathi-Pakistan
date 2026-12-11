import { Link } from 'react-router-dom';
import { MapPin, Clock, ChevronRight } from 'lucide-react';
import { Card } from '../../components/ui/Layout';
import { StatusBadge } from '../../components/ui/Layout';
import { fmtDateTime } from '../../utils/format';

export const estimateText = (q) => {
  if (!q) return null;
  if (q.estimatedMinutes === null) return 'Estimated wait unavailable';
  if (q.estimatedMinutes === 0) return 'You are next';
  return `≈ ${q.estimatedMinutes} min${q.estimateBasis === 'provider_configured' ? ' (based on provider average)' : ' (based on today\'s service times)'}`;
};

export default function TokenCard({ t }) {
  return (
    <Link to={`/tokens/${t.id}`} className="block focus-visible:rounded-xl">
      <Card className="flex items-center gap-4 p-4 transition-shadow hover:shadow-md">
        <div className="flex h-16 w-20 shrink-0 flex-col items-center justify-center rounded-lg bg-brand-50 text-brand-800"><span className="text-[10px] uppercase tracking-wide">Token</span><span className="text-xl font-bold">{t.code}</span></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold text-slate-900">{t.service.name}</p><StatusBadge status={t.status} /></div>
          <p className="truncate text-sm text-slate-600">{t.organisation.name} · {t.branch.name}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{t.branch.area}</span>
            {t.queue && t.status === 'WAITING' && <span className="flex items-center gap-1 font-medium text-amber-700"><Clock className="h-3 w-3" />Position {t.queue.position} · {estimateText(t.queue)}</span>}
            {t.status === 'CALLED' && t.counter && <span className="font-medium text-sky-700">Go to {t.counter.name}</span>}
            {!t.queue && <span>{fmtDateTime(t.bookedAt)}</span>}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-slate-300" />
      </Card>
    </Link>
  );
}
