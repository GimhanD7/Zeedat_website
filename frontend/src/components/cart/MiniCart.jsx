import { ShoppingBag } from 'lucide-react';
import { Button, Drawer } from '../ui/index.js';
import { useCartStore } from '../../store/cartStore.js';
import useCartQuote from '../../hooks/useCartQuote.js';
import { useSiteStore } from '../../store/siteStore.js';
import { formatPrice } from '../../utils/formatPrice.js';
import { cartHref, checkoutHref, shopHref } from '../../utils/routes.js';
import useHashChange from '../../hooks/useHashChange.js';
import CartLineItem from './CartLineItem.jsx';
import '../../styles/cart.css';

/**
 * Mini cart drawer (native dialog via Drawer: focus is contained, Escape and
 * the backdrop close it, focus returns to the header cart button). Opened by
 * the header cart button and the "View cart" action on add-to-cart toasts;
 * closes on any navigation.
 */
export default function MiniCart() {
  const open = useCartStore(state => state.drawerOpen);
  const close = useCartStore(state => state.closeDrawer);
  useHashChange(close);
  return open ? <MiniCartDrawer close={close} /> : null;
}

function MiniCartDrawer({ close }) {
  const items = useCartStore(state => state.items);
  const isSample = useSiteStore(state => state.isSample);
  const { quote, status } = useCartQuote();

  const footer = items.length ? (
    <div className="ck-mini__footer">
      <p className="ck-mini__subtotal"><span>Subtotal</span><strong>{formatPrice(quote.subtotal, 'LKR')}</strong></p>
      {quote.discount > 0 && <p className="ck-mini__note">{quote.discountLabel}: −{formatPrice(quote.discount, 'LKR')}</p>}
      <p className="ck-mini__note">{status === 'error' ? 'We couldn’t check these prices just now. ' : ''}Provisional.{isSample ? ' Sample prices;' : ''} {isSample ? 'delivery' : 'Delivery'} is confirmed at checkout.</p>
      {!quote.valid && status !== 'updating' && <p className="ck-mini__warning" role="note">Some items need attention before checkout.</p>}
      <div className="ck-mini__actions">
        <Button href={checkoutHref()} block disabled={!quote.valid}>Checkout</Button>
        <Button href={cartHref()} variant="outline" block>View cart</Button>
      </div>
    </div>
  ) : null;

  return (
    <Drawer open onClose={close} title={`Your cart${quote.itemCount ? ` (${quote.itemCount})` : ''}`} closeLabel="Close cart" className="ck-mini" footer={footer}>
      {items.length ? (
        <ul className="ck-lines ck-lines--compact" aria-label="Items in your cart">
          {quote.lines.map(line => <CartLineItem key={line.key} line={line} mode="compact" idPrefix="mini" />)}
        </ul>
      ) : (
        <div className="ck-mini__empty">
          <ShoppingBag size={32} aria-hidden="true" />
          <p className="ck-mini__empty-title">Your cart is empty</p>
          <p>Browse the store and add something you like.</p>
          <Button href={shopHref()}>Shop all products</Button>
        </div>
      )}
    </Drawer>
  );
}
