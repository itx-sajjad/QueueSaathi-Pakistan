import { Compass } from 'lucide-react';
import Button from '../components/ui/Button';
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <Compass className="h-14 w-14 text-brand-600" /><p className="mt-4 text-6xl font-extrabold text-slate-900">404</p>
      <h1 className="mt-2 text-xl font-semibold text-slate-800">This page could not be found</h1>
      <p className="mt-1 text-sm text-slate-500">The link may be broken, or the page may have been moved.</p>
      <div className="mt-6 flex gap-3"><Button to="/">Go home</Button><Button to="/search" variant="secondary">Find services</Button></div>
    </div>
  );
}
