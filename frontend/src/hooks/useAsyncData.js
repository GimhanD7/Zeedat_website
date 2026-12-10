import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuthStore } from '../store/authStore.js';

/**
 * Loads data from an async service function.
 * Returns { status: 'loading' | 'ready' | 'error', data, error, reload, setData }.
 * Results that arrive after unmount or a newer request are ignored. A 401
 * (session ended) signs the customer out locally.
 */
export default function useAsyncData(load, deps = []) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const request = useRef(0);
  const run = useCallback(() => {
    const id = ++request.current;
    setState(current => ({ ...current, status: 'loading', error: null }));
    load().then(
      data => { if (id === request.current) setState({ status: 'ready', data, error: null }); },
      error => {
        if (error?.status === 401) useAuthStore.getState().expire(); // session ended: the guard sends them to sign in
        if (id === request.current) setState({ status: 'error', data: null, error });
      },
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { run(); return () => { request.current += 1; }; }, [run]);
  const setData = useCallback(update => setState(current => ({ ...current, data: typeof update === 'function' ? update(current.data) : update })), []);
  return { ...state, reload: run, setData };
}
