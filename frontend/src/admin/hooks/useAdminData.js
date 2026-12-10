import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads admin data with an abortable service call. While a new request runs
 * the previous answer stays in `data` (with `loading` true), so changing a
 * filter dims the page instead of emptying it.
 */
export default function useAdminData(load, deps) {
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const controller = useRef(null);
  const run = useCallback(() => {
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setState(current => ({ ...current, loading: true, error: null }));
    load(active.signal).then(
      data => { if (!active.signal.aborted) setState({ loading: false, data, error: null }); },
      error => { if (!active.signal.aborted) setState({ loading: false, data: null, error }); },
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); return () => controller.current?.abort(); }, [run]);
  return { ...state, reload: run };
}
