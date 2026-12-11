import { useCallback, useEffect, useRef, useState } from 'react';

/** Loads data with loading/error state. `reload()` refetches; deps re-run automatically. */
export function useAsync(fn, deps = [], { immediate = true } = {}) {
  const [state, setState] = useState({ data: null, loading: immediate, error: null });
  const fnRef = useRef(fn); fnRef.current = fn;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const run = useCallback(async (silent = false) => {
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));
    try { const data = await fnRef.current(); if (alive.current) setState({ data, loading: false, error: null }); return data; }
    catch (error) { if (alive.current) setState((s) => ({ data: silent ? s.data : null, loading: false, error })); return null; }
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (immediate) run(); }, deps);
  return { ...state, reload: () => run(false), refresh: () => run(true), setData: (data) => setState((s) => ({ ...s, data })) };
}
