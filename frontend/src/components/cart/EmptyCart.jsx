import { ShoppingBag } from 'lucide-react';
import { Button, EmptyState } from '../ui/index.js';
import { categoryHref, shopHref, wishlistHref } from '../../utils/routes.js';

/** Empty cart state for the cart page and checkout. */
export default function EmptyCart({ headingLevel = 2 }) {
  return (
    <EmptyState icon={<ShoppingBag size={28} />} headingLevel={headingLevel} title="Your cart is empty"
      actions={<>
        <Button href={shopHref()}>Shop all products</Button>
        <Button href={categoryHref('smartphones')} variant="secondary">Smartphones</Button>
        <Button href={wishlistHref()} variant="outline">View wishlist</Button>
      </>}>
      Items you add are saved on this device, so you can come back to them later.
    </EmptyState>
  );
}
