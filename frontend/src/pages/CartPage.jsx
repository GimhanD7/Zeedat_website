import { useEffect } from 'react';
import { ArrowLeft, Lock } from 'lucide-react';
import { Breadcrumbs, Button, Container, Eyebrow } from '../components/ui/index.js';
import { CartLineItem, DiscountCodeForm, EmptyCart, FulfilmentPicker, OrderTotals } from '../components/cart/CartComponents.jsx';
import { useAuthStore } from '../store/authStore.js';
import { useCartStore } from '../store/cartStore.js';
import useCartQuote from '../hooks/useCartQuote.js';
import { useSiteStore } from '../store/siteStore.js';
import { findFulfilment } from '../services/checkoutService.js';
import { checkoutHref, homeHref, shopHref } from '../utils/routes.js';
import '../styles/cart.css';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';

/**
 * #/cart (React Router). The server prices the cart on every change
 * (hooks/useCartQuote.js); the summary stays provisional until the order is placed.
 */
export default function CartPage() {
  const items = useCartStore(state => state.items);
  const delivery = useCartStore(state => state.delivery);
  const { checkout, isSample } = useSiteStore();
  const signedIn = useAuthStore(state => state.status === 'signed-in');
  const { quote, status, refresh } = useCartQuote();
  const updating = status === 'updating';

  useEffect(() => {
    document.title = 'Your cart | ZEEDAT';
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return () => { document.title = SITE_TITLE; };
  }, []);

  return (
    <div className="ck-page">
      <Container>
        <Breadcrumbs className="ck-breadcrumbs" items={[{ label: 'Home', href: homeHref() }, { label: 'Cart' }]} />
        <header className="ck-head">
          <Eyebrow>Shopping</Eyebrow>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Your cart</h1>
          {items.length > 0 && <p className="ck-head__lede" role="status">{quote.itemCount} {quote.itemCount === 1 ? 'item' : 'items'} · {signedIn ? 'saved in your account' : 'saved on this device'}</p>}
        </header>

        {!items.length ? <EmptyCart /> : (
          <div className="ck-layout">
            <section className="ck-main" aria-labelledby="cart-items-title">
              <h2 className="zd-visually-hidden" id="cart-items-title">Items</h2>
              <ul className="ck-lines" aria-label="Items in your cart">
                {quote.lines.map(line => <CartLineItem key={line.key} line={line} mode="full" idPrefix="cart" />)}
              </ul>
              <a className="ck-back" href={shopHref()}><ArrowLeft size={16} aria-hidden="true" />Continue shopping</a>
            </section>

            <aside className="ck-aside" aria-labelledby="cart-summary-title">
              <div className="ck-panel">
                <h2 className="ck-panel__title" id="cart-summary-title">Order summary</h2>
                <FulfilmentPicker />
                <DiscountCodeForm idPrefix="cart" problem={status === 'ready' ? quote.couponMessage : null} />
                <OrderTotals totals={quote} itemCount={quote.itemCount} fulfilmentLabel={findFulfilment(delivery)?.label || 'Delivery'} sample={isSample} updating={updating} />
                {status === 'error' && <p className="ck-warning" role="alert">We couldn’t check prices and stock. <button type="button" className="ck-link-button" onClick={refresh}>Try again</button></p>}
                {checkout?.acceptingOrders === false && <p className="ck-warning" role="note">Online orders are not open yet. Your cart is kept for when they are.</p>}
                {!quote.valid && status === 'ready' && <p className="ck-warning" role="note">Some items need attention. Change the option, lower the quantity or remove them to continue.</p>}
                <Button href={checkoutHref()} size="lg" block disabled={(!quote.valid && !updating) || checkout?.acceptingOrders === false}>Continue to checkout</Button>
                <p className="ck-secure"><Lock size={14} aria-hidden="true" />Card details are only ever entered on our payment provider’s secure page.</p>
              </div>
            </aside>
          </div>
        )}
      </Container>
    </div>
  );
}
