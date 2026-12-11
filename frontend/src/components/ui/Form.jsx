import { useId } from 'react';

export function Field({ label, error, hint, children, id }) {
  return (
    <div>
      {label && <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>}
      {children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p className="mt-1 text-xs text-red-600" role="alert">{error}</p>}
    </div>
  );
}
const base = 'w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-100';
const border = (e) => (e ? 'border-red-400' : 'border-slate-300');

export function Input({ label, error, hint, className = '', ...p }) {
  const id = useId();
  return <Field label={label} error={error} hint={hint} id={id}><input id={id} aria-invalid={!!error} className={`${base} ${border(error)} ${className}`} {...p} /></Field>;
}
export function Select({ label, error, hint, children, className = '', ...p }) {
  const id = useId();
  return <Field label={label} error={error} hint={hint} id={id}><select id={id} aria-invalid={!!error} className={`${base} ${border(error)} ${className}`} {...p}>{children}</select></Field>;
}
export function Textarea({ label, error, hint, ...p }) {
  const id = useId();
  return <Field label={label} error={error} hint={hint} id={id}><textarea id={id} rows={3} aria-invalid={!!error} className={`${base} ${border(error)}`} {...p} /></Field>;
}
export function Checkbox({ label, ...p }) {
  return <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700"><input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600" {...p} />{label}</label>;
}
/** Turns API validation details [{field,message}] into {field: message} */
export const fieldErrors = (err) => Object.fromEntries((err?.details || []).map((d) => [d.field.split('.').pop(), d.message]));
