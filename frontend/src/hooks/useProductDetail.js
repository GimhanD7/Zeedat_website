import { useCallback, useEffect, useState } from 'react';
import { getProductDetail } from '../services/productService.js';

/**
 * Loads one product by slug, with its related products and accessories.
 * - status: 'loading' | 'ready' | 'not-found' | 'error'
 * The page is keyed by slug, so each product starts from a clean state.
 */
export default function useProductDetail(slug) {
  const [state, setState] = useState({ status: 'loading', product: null, related: [], accessories: [], error: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState(previous => ({ ...previous, status: 'loading', error: null }));
    getProductDetail(slug, { signal: controller.signal })
      .then(found => setState({ status: found ? 'ready' : 'not-found', product: null, related: [], accessories: [], ...found, error: null }))
      .catch(error => {
        if (error.name === 'AbortError') return;
        setState({ status: 'error', product: null, related: [], accessories: [], error });
      });
    return () => controller.abort();
  }, [slug, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return { ...state, retry };
}
