import { useEffect, useRef, useState } from 'react';
import { Check, CircleAlert, X } from 'lucide-react';
import { Button, TextField } from '../ui/index.js';
import { SAMPLE_MODE } from '../../config/dataSource.js';
import { useCartStore } from '../../store/cartStore.js';
import { checkDiscountCode } from '../../services/discountService.js';

/**
 * Discount code entry. The server checks the code against this cart
 * (services/discountService.js); the applied code is kept for this visit only.
 * `problem` says why an applied code stopped counting, e.g. after removing
 * items. Results are announced through a live region.
 */
export default function DiscountCodeForm({ idPrefix = 'cart', problem = null }) {
  const coupon = useCartStore(state => state.coupon);
  const setCoupon = useCartStore(state => state.setCoupon);
  const [code, setCode] = useState('');
  const [error, setError] = useState(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const controller = useRef(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function apply(event) {
    event.preventDefault();
    controller.current?.abort();
    controller.current = new AbortController();
    setBusy(true); setError(null); setStatus('');
    try {
      const result = await checkDiscountCode(code, { items: useCartStore.getState().items, signal: controller.current.signal });
      if (result.valid) {
        setCoupon(result.code);
        setCode('');
        setStatus(`${result.label} applied.`);
      } else {
        setError(result.message);
      }
    } catch (failure) {
      if (failure.name !== 'AbortError') setError(failure.status === 429 ? failure.message : 'We couldn’t check that code. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function remove() {
    setCoupon('');
    setStatus('Discount code removed.');
  }

  return (
    <div className="ck-discount">
      {coupon ? (
        <div className="ck-discount__applied">
          {problem ? <p><CircleAlert size={16} aria-hidden="true" /><span>{problem}</span></p> : <p><Check size={16} aria-hidden="true" /><span>Code <strong>{coupon}</strong> applied</span></p>}
          <button type="button" className="ck-link-button" onClick={remove}><X size={14} aria-hidden="true" />Remove<span className="zd-visually-hidden"> discount code {coupon}</span></button>
        </div>
      ) : (
        <form className="ck-discount__form" onSubmit={apply} noValidate>
          <TextField id={`${idPrefix}-discount`} label="Discount code" value={code} autoComplete="off" autoCapitalize="characters" spellCheck={false}
            maxLength={40} error={error} hint={SAMPLE_MODE ? 'Sample code for this preview: DEMO10.' : undefined} onChange={event => { setCode(event.target.value); setError(null); }} />
          <Button type="submit" variant="outline" loading={busy} disabled={!code.trim()}>Apply</Button>
        </form>
      )}
      <p className="zd-visually-hidden" role="status">{status}</p>
    </div>
  );
}
