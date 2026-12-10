import { useCallback, useEffect, useMemo, useState } from 'react';
import { ensureProducts, getProductsByIds, isProductKnown } from '../services/productService.js';
import { useProductStore } from '../store/productStore.js';

/**
 * Products by id for saved lists, the cart and rails:
 * { status: 'loading' | 'ready' | 'error', products, retry }.
 * Known products show at once and are refreshed when they are older than a
 * minute; 'error' means some could not be loaded. Products that are no longer
 * listed are left out.
 */
export default function useProducts(ids) {
  const records = useProductStore(state => state.records);
  const [failedKey, setFailedKey] = useState(null);
  const key = ids.join(',');
  const load = useCallback(() => {
    setFailedKey(null);
    if (key) ensureProducts(key.split(',')).catch(() => setFailedKey(key));
  }, [key]);
  useEffect(load, [load]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `records` is what getProductsByIds reads
  const products = useMemo(() => getProductsByIds(key ? key.split(',') : []), [key, records]);
  const complete = !key || key.split(',').every(isProductKnown);
  return { status: complete ? 'ready' : failedKey === key ? 'error' : 'loading', products, retry: load };
}
