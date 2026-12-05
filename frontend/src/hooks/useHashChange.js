import { useEffect, useRef } from 'react';

/** Runs callback on every hash navigation (menus use it to close after a link is followed). */
export default function useHashChange(callback) {
  const latest = useRef(callback);
  latest.current = callback;
  useEffect(() => {
    const listener = () => latest.current();
    window.addEventListener('hashchange', listener);
    return () => window.removeEventListener('hashchange', listener);
  }, []);
}
