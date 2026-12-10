import { useCallback, useEffect, useState } from 'react';
import { getCatalogue } from '../services/catalogueService.js';

/**
 * Loads a catalogue page for { category, sub, query, search }.
 * - status: 'loading' | 'ready' | 'error'
 * - data: the latest successful response, kept while a new request loads so
 *   filter changes dim the grid instead of blanking it.
 * Superseded requests are aborted.
 */
export default function useCatalogue({ category = null, sub = null, query = '', search = '' }) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ ...previous, status: 'loading', error: null }));
    getCatalogue({ category, sub, query, search }, { signal: controller.signal })
      .then(data => setState({ status: 'ready', data, error: null }))
      .catch(error => {
        if (error.name === 'AbortError') return;
        setState(previous => ({ ...previous, status: 'error', error }));
      });
    return () => controller.abort();
  }, [category, sub, query, search, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { ...state, retry };
}
