import { ShoppingBag } from 'lucide-react';
import { Button, Price } from '../ui/index.js';

/**
 * Phone and tablet purchase bar, shown once the main purchase actions scroll
 * out of view (below 1024px; the desktop panel stays in view). It repeats the
 * selected option, its price and Add to cart, with the same disabled state.
 */
export default function StickyPurchaseBar({ product, variant, optionLabel, orderable, onAdd }) {
  return (
    <div className="pd-sticky zd-tone-dark" role="region" aria-label="Quick purchase">
      <div className="pd-sticky__inner">
        <div className="pd-sticky__info">
          <p className="pd-sticky__name">{product.name}</p>
          {optionLabel && <p className="pd-sticky__option">{optionLabel}</p>}
          <Price amount={variant.price} compareAt={variant.compareAt} currency={variant.currency} className="pd-sticky__price" />
        </div>
        <Button className="pd-sticky__add" disabled={!orderable} onClick={onAdd} iconStart={<ShoppingBag size={18} aria-hidden="true" />}>
          {orderable ? 'Add to cart' : 'Unavailable'}
        </Button>
      </div>
    </div>
  );
}
