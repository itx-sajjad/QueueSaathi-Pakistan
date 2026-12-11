import { Link } from 'react-router-dom';
export default function Logo({ light }) {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="QueueSaathi Pakistan home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M4 5h16v4H4zM4 11h11v4H4zM4 17h6v3H4z" /><circle cx="18" cy="17" r="3" fill="#fbbf24" /></svg></span>
      <span className={`text-lg font-bold leading-none ${light ? 'text-white' : 'text-slate-900'}`}>QueueSaathi<span className="block text-[10px] font-medium uppercase tracking-widest text-brand-600">Pakistan</span></span>
    </Link>
  );
}
