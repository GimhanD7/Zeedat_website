import { Clock3, MapPin } from 'lucide-react';
import { ChoiceGroup } from '../ui/index.js';
import { useCartStore } from '../../store/cartStore.js';
import { useSiteStore } from '../../store/siteStore.js';

/**
 * Delivery or store pickup, shared by the cart page and checkout (the choice
 * lives in the cart store). Fees, timings and the pickup location come from
 * the checkout config and read "to be confirmed" while unknown.
 */
export default function FulfilmentPicker({ onChange, error }) {
  const delivery = useCartStore(state => state.delivery);
  const setDelivery = useCartStore(state => state.setDelivery);
  const options = useSiteStore(state => state.checkout)?.fulfilment || [];
  const chosen = options.find(option => option.id === delivery) || options[0];
  if (!chosen) return null; // not loaded: the page says so

  return (
    <div className="ck-fulfilment">
      <ChoiceGroup legend="How would you like to receive your order?" name="fulfilment" value={chosen.id} error={error}
        options={options.map(option => ({ value: option.id, label: option.label, description: option.description, meta: option.fee === null ? 'Fee to be confirmed' : undefined }))}
        onChange={value => { setDelivery(value); onChange?.(value); }} />
      <div className="ck-estimate" aria-live="polite">
        <p><Clock3 size={16} aria-hidden="true" /><span><strong>{chosen.id === 'pickup' ? 'Ready for pickup' : 'Delivery estimate'}:</strong> {chosen.estimate || 'to be confirmed'}</span></p>
        {chosen.id === 'pickup' && <p><MapPin size={16} aria-hidden="true" /><span><strong>Pickup store:</strong> {chosen.location || 'to be confirmed'}</span></p>}
      </div>
    </div>
  );
}
