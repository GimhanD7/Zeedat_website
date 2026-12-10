import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SAMPLE_MODE } from '../config/dataSource.js';
import { applyServerQuote, quoteCart, requestQuote } from '../services/cartService.js';
import { ensureProducts, getProductById } from '../services/productService.js';
import { useCartStore } from '../store/cartStore.js';
import useProducts from './useProducts.js';

const WAIT_MS = 250;

/**
 * The cart with prices. Shows a figure from the loaded catalogue at once and
 * replaces it with the server's answer (POST /cart/quote), which knows the
 * current price, stock and discount.
 * { quote, status: 'updating' | 'ready' | 'error', confirmed, refresh }
 * `confirmed`: the figures are the server's answer for exactly this cart.
 */
export default function useCartQuote() {
  const items = useCartStore(state => state.items);
  const coupon = useCartStore(state => state.coupon);
  const delivery = useCartStore(state => state.delivery);
  const { status: productStatus, products, retry: retryProducts } = useProducts(items.map(item => item.productId));
  const key = JSON.stringify([items.map(item => [item.productId, item.variantId, item.quantity]), coupon]);
  const [answer, setAnswer] = useState({ key: null, data: null });
  const [failedKey, setFailedKey] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const latest = useRef({});
  latest.current = { items, coupon };

  useEffect(() => {
    if (SAMPLE_MODE || !latest.current.items.length) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const sent = latest.current;
        const data = await requestQuote(sent.items, sent.coupon, { signal: controller.signal });
        setAnswer({ key, data });
        setFailedKey(null);
        // A different price here means the loaded product is out of date.
        const changed = data.lines.filter(line => {
          const variant = getProductById(line.productId)?.variants.find(item => item.id === line.variantId);
          return line.unitPrice !== null && variant && variant.price !== line.unitPrice;
        });
        if (changed.length) ensureProducts(changed.map(line => line.productId), { refresh: true }).catch(() => {});
      } catch (error) {
        if (error.name !== 'AbortError') setFailedKey(key);
      }
    }, WAIT_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, attempt]);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `products` is what quoteCart reads
  const local = useMemo(() => quoteCart(items, { coupon, delivery }), [items, coupon, delivery, products]);
  const confirmed = SAMPLE_MODE || !items.length || answer.key === key;
  const refresh = useCallback(() => { setAnswer(current => ({ ...current, key: null })); setFailedKey(null); retryProducts(); setAttempt(value => value + 1); }, [retryProducts]);
  return {
    quote: answer.data && items.length ? applyServerQuote(local, answer.data, { current: answer.key === key }) : local,
    status: confirmed ? 'ready' : failedKey === key || productStatus === 'error' ? 'error' : 'updating',
    confirmed,
    refresh,
  };
}
