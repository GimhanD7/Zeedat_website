import { useCallback, useEffect, useState } from 'react';
import { getHomepageContent } from '../services/homepageService.js';

/** Loads homepage content: { status: 'loading' | 'ready' | 'error', content, retry }. */
export default function useHomepageContent() {
  const [state, setState] = useState({ status: 'loading', content: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getHomepageContent({ signal: controller.signal })
      .then(content => setState({ status: 'ready', content }))
      .catch(error => { if (error.name !== 'AbortError') setState({ status: 'error', content: null }); });
    return () => controller.abort();
  }, [attempt]);
  const retry = useCallback(() => { setState({ status: 'loading', content: null }); setAttempt(value => value + 1); }, []);
  return { ...state, retry };
}
