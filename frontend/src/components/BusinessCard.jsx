import { Link } from 'react-router-dom';
import { MapPin, Clock, Users, BadgeCheck, Building2, Ticket, Info } from 'lucide-react';
import { Badge, Card } from './ui/Layout';
import Button from './ui/Button';

export default function BusinessCard({ b }) {
  return (
    <Card className="flex flex-col p-5 transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="teal">{b.category.name}</Badge>
        {b.verified && <Badge tone="green"><BadgeCheck className="h-3 w-3" />Verified</Badge>}
        {b.isGovernment && <Badge tone="amber"><Building2 className="h-3 w-3" />Government-type (unofficial listing)</Badge>}
        {b.isDemo && <Badge tone="slate">Demo data</Badge>}
      </div>
      <h3 className="mt-3 text-lg font-semibold text-slate-900">{b.organisationName}</h3>
      <p className="text-sm text-slate-600">{b.branchName}</p>
      <ul className="mt-3 space-y-1.5 text-sm text-slate-600">
        <li className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" /><span>{b.area}, {b.city}{b.distanceText && <strong className="ml-2 text-brand-800">{b.distanceText} away</strong>}{b.distanceUnavailable && <em className="ml-2 text-slate-400">distance unavailable</em>}</span></li>
        <li className="flex items-center gap-2"><Clock className="h-4 w-4 text-slate-400" /><span className={b.openNow ? 'font-medium text-emerald-700' : 'text-slate-500'}>{b.openNow ? 'Open now' : 'Closed now'}</span><span className="text-slate-400">· {b.todayHours}</span></li>
        <li className="flex items-center gap-2"><Users className="h-4 w-4 text-slate-400" />{b.waitingNow} waiting · {b.serviceCount} service{b.serviceCount === 1 ? '' : 's'}</li>
        <li className="flex items-center gap-2">{b.onlineBookingAvailable ? <><Ticket className="h-4 w-4 text-emerald-600" />Online token booking supported</> : <><Info className="h-4 w-4 text-slate-400" />Walk-in only (no online booking)</>}</li>
      </ul>
      <div className="mt-auto pt-4"><Button to={`/business/${b.organisationId}?branch=${b.branchId}`} variant="secondary" className="w-full">View details{b.onlineBookingAvailable ? ' & book' : ''}</Button></div>
    </Card>
  );
}
