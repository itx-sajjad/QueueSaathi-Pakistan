import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const Ctx = createContext(null);
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const remove = useCallback((id) => setItems((l) => l.filter((t) => t.id !== id)), []);
  const push = useCallback((type, message) => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l.slice(-3), { id, type, message }]);
    setTimeout(() => remove(id), 5000);
  }, [remove]);
  const api = useMemo(() => ({ success: (m) => push('success', m), error: (m) => push('error', m), info: (m) => push('info', m) }), [push]);
  const icon = { success: CheckCircle2, error: AlertCircle, info: Info };
  const color = { success: 'bg-emerald-600', error: 'bg-red-600', info: 'bg-slate-800' };
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="fixed bottom-4 right-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2" role="region" aria-live="polite" aria-label="Notifications">
        {items.map((t) => { const I = icon[t.type]; return (
          <div key={t.id} className={`${color[t.type]} flex items-start gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg`}>
            <I className="mt-0.5 h-4 w-4 shrink-0" /><p className="flex-1">{t.message}</p>
            <button onClick={() => remove(t.id)} aria-label="Dismiss" className="opacity-80 hover:opacity-100"><X className="h-4 w-4" /></button>
          </div>); })}
      </div>
    </Ctx.Provider>
  );
}
