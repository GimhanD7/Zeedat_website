import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Lock, UserRound } from 'lucide-react';
import { Breadcrumbs, Button, Container, EmptyState, ErrorState, Eyebrow } from '../components/ui/index.js';
import { CartLineItem, EmptyCart, OrderTotals } from '../components/cart/CartComponents.jsx';
import CheckoutStep from '../components/checkout/CheckoutStep.jsx';
import { ContactForm, FulfilmentForm, PaymentForm } from '../components/checkout/CheckoutForms.jsx';
import { toast } from '../store/toastStore.js';
import { useCartStore } from '../store/cartStore.js';
import { CHECKOUT_STEPS, useCheckoutStore } from '../store/checkoutStore.js';
import { SAMPLE_MODE } from '../config/dataSource.js';
import useCartQuote from '../hooks/useCartQuote.js';
import { currentWhatsApp } from '../services/companyService.js';
import { loadSite } from '../services/siteService.js';
import { useSiteStore } from '../store/siteStore.js';
import { checkoutIsValid, findFulfilment, findPaymentMethod, placeOrder, saveConfirmation, toConfirmation, validateCheckout } from '../services/checkoutService.js';
import { startPayment } from '../services/paymentService.js';
import { openWhatsApp, whatsappOrderHref } from '../utils/whatsapp.js';
import { provinceOf } from '../config/sriLanka.js';
import { accountHref, cartHref, homeHref, signInHref } from '../utils/routes.js';
import { displayName, useAuthStore } from '../store/authStore.js';
import { listAddresses, recordCheckoutOrder } from '../services/accountService.js';
import '../styles/cart.css';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';

function ContactSummary({ contact }) {
  return <p>{contact.name}<br />{contact.email}<br />{contact.phone}</p>;
}

function FulfilmentSummary({ fulfilment, address }) {
  const option = findFulfilment(fulfilment);
  if (!option?.requiresAddress) return <p><strong>{option?.label}</strong><br />Pickup store to be confirmed</p>;
  return (
    <p>
      <strong>{option.label}</strong><br />
      {address.recipient}<br />
      {address.line1}{address.line2 && <>, {address.line2}</>}<br />
      {address.city}, {address.district} District, {provinceOf(address.district)} Province{address.postalCode && <> {address.postalCode}</>}<br />
      Sri Lanka
    </p>
  );
}

/**
 * #/checkout (React Router). Guest checkout in four steps (contact, delivery,
 * payment, review). Details live in store/checkoutStore.js (memory only).
 * The order is sent once the server has confirmed the figures on screen
 * (services/checkoutService.js). No card data is ever entered here.
 */
export default function CheckoutPage() {
  const navigate = useNavigate();
  const items = useCartStore(state => state.items);
  const coupon = useCartStore(state => state.coupon);
  const fulfilment = useCartStore(state => state.delivery);
  const checkout = useCheckoutStore();
  const [placing, setPlacing] = useState(false);
  const [failure, setFailure] = useState(null);
  const placingRef = useRef(false);
  const { quote, status: quoteStatus, confirmed, refresh } = useCartQuote();
  const { checkout: options, isSample } = useSiteStore();
  const updating = quoteStatus === 'updating';
  const fulfilmentLabel = findFulfilment(fulfilment)?.label || 'Delivery';
  const user = useAuthStore(state => state.user);

  // Signed in: prefill contact details and the default address (typed values are kept).
  useEffect(() => {
    if (!user) return undefined;
    let live = true;
    const contact = { name: displayName(user), email: user.email, phone: user.phone || '' };
    useCheckoutStore.getState().prefill({ customerId: user.id, contact });
    listAddresses().then(({ addresses }) => {
      const preferred = addresses.find(item => item.isDefault);
      if (live && preferred) useCheckoutStore.getState().prefill({ customerId: user.id, contact, address: preferred });
    }, () => {});
    return () => { live = false; };
  }, [user]);

  useEffect(() => {
    document.title = 'Checkout | ZEEDAT';
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return () => { document.title = SITE_TITLE; };
  }, []);

  if (!items.length) {
    return (
      <div className="ck-page">
        <Container>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Checkout</h1>
          <EmptyCart />
        </Container>
      </div>
    );
  }

  if (!options || options.acceptingOrders === false) {
    return (
      <div className="ck-page">
        <Container>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Checkout</h1>
          {options
            ? <EmptyState icon={<Lock size={28} />} headingLevel={2} title="Online orders are not open yet" actions={<Button href={cartHref()}>Back to your cart</Button>}>Your cart is kept for when they open.</EmptyState>
            : <ErrorState title="Checkout didn’t load" headingLevel={2} actions={<Button onClick={loadSite}>Try again</Button>}>Your cart is safe. Check your connection and try again.</ErrorState>}
        </Container>
      </div>
    );
  }

  const stateOf = id => (checkout.step === id ? 'current' : checkout.completed.includes(id) ? 'done' : 'upcoming');
  const draft = { contact: checkout.contact, fulfilment, address: checkout.address, paymentMethod: checkout.paymentMethod, customerId: checkout.customerId };
  const ready = checkoutIsValid(validateCheckout(draft)) && CHECKOUT_STEPS.slice(0, 3).every(step => checkout.completed.includes(step.id));
  const method = findPaymentMethod(checkout.paymentMethod);

  async function place() {
    if (placingRef.current) return; // one submission at a time
    placingRef.current = true;
    setPlacing(true);
    setFailure(null);
    try {
      const order = await placeOrder({ items, checkout: draft, coupon, quote });
      recordCheckoutOrder(order); // sample data only: the server links orders to the signed-in customer itself
      const payment = startPayment(order);
      if (payment.status === 'redirecting') return; // leaving for the provider's page
      const confirmation = toConfirmation(order, { paymentStatus: payment.status });
      saveConfirmation(confirmation);
      // The order is stored: hand the shopper over to ZEEDAT's WhatsApp. If the browser blocks it, the confirmation page has the button.
      openWhatsApp(whatsappOrderHref({ number: currentWhatsApp(), order: confirmation }));
      navigate(`/checkout/confirmation/${order.reference}`);
      useCartStore.getState().clear();
      useCheckoutStore.getState().reset();
    } catch (error) {
      setFailure(error.message || 'We couldn’t place your order. Try again.');
      toast.error('Order not placed', { message: error.message });
      if (['cart-changed', 'price-changed'].includes(error.code)) refresh();
    } finally {
      placingRef.current = false;
      setPlacing(false);
    }
  }

  const summary = (
    <>
      <ul className="ck-lines ck-lines--readonly" aria-label="Items in this order">
        {quote.lines.map(line => <CartLineItem key={line.key} line={line} mode="readonly" />)}
      </ul>
      <OrderTotals totals={quote} itemCount={quote.itemCount} fulfilmentLabel={fulfilmentLabel} sample={isSample} updating={updating} />
      <a className="ck-link" href={cartHref()}>Edit cart</a>
    </>
  );

  return (
    <div className="ck-page">
      <Container>
        <Breadcrumbs className="ck-breadcrumbs" items={[{ label: 'Home', href: homeHref() }, { label: 'Cart', href: cartHref() }, { label: 'Checkout' }]} />
        <header className="ck-head">
          <Eyebrow>Secure checkout</Eyebrow>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Checkout</h1>
          {SAMPLE_MODE
            ? <p className="ck-preview" role="note">Preview: placing an order here is simulated. Nothing is sent to ZEEDAT and no payment is taken.</p>
            : isSample && <p className="ck-preview" role="note">Test store: orders are stored as test orders for sample products. Nothing is delivered and no payment is taken.</p>}
        </header>

        <details className="ck-mobile-summary">
          <summary>Order summary <span>{quote.itemCount} {quote.itemCount === 1 ? 'item' : 'items'} · provisional</span></summary>
          <div className="ck-mobile-summary__body">{summary}</div>
        </details>

        <div className="ck-layout">
          <div className="ck-main ck-steps">
            <ol className="ck-progress" aria-label="Checkout steps">
              {CHECKOUT_STEPS.map((step, index) => (
                <li key={step.id} className={`is-${stateOf(step.id)}`} aria-current={checkout.step === step.id ? 'step' : undefined}>
                  <span aria-hidden="true">{index + 1}</span>{step.label}
                </li>
              ))}
            </ol>

            <CheckoutStep id="step-contact" number={1} title="Contact details" state={stateOf('contact')} focusOnOpen={checkout.completed.length > 0}
              onEdit={() => checkout.goTo('contact')} summary={<ContactSummary contact={checkout.contact} />}>
              <div className="ck-guest">
                <UserRound size={18} aria-hidden="true" />
                {user
                  ? <p>Signed in as <strong>{displayName(user)}</strong>. This order will appear in <a href={accountHref('orders')}>your orders</a>.</p>
                  : <p>You’re checking out as a guest. <a href={signInHref('/checkout')}>Sign in</a> to use saved details, or continue below.</p>}
              </div>
              <ContactForm onDone={() => checkout.complete('contact')} />
            </CheckoutStep>

            <CheckoutStep id="step-fulfilment" number={2} title="Delivery or pickup" state={stateOf('fulfilment')}
              onEdit={() => checkout.goTo('fulfilment')} summary={<FulfilmentSummary fulfilment={fulfilment} address={checkout.address} />}>
              <FulfilmentForm onDone={() => checkout.complete('fulfilment')} />
            </CheckoutStep>

            <CheckoutStep id="step-payment" number={3} title="Payment method" state={stateOf('payment')}
              onEdit={() => checkout.goTo('payment')} summary={<p><strong>{method?.label}</strong><br />{method?.kind === 'hosted' ? 'Paid on the provider’s secure page' : method?.description}</p>}>
              <PaymentForm onDone={() => checkout.complete('payment')} />
            </CheckoutStep>

            <CheckoutStep id="step-review" number={4} title="Review and place order" state={stateOf('review')}>
              <div className="ck-review">
                <p>Check your order. You can still edit any step above.</p>
                <ul className="ck-lines ck-lines--readonly" aria-label="Items to order">
                  {quote.lines.map(line => <CartLineItem key={line.key} line={line} mode="readonly" />)}
                </ul>
                <OrderTotals totals={quote} itemCount={quote.itemCount} fulfilmentLabel={fulfilmentLabel} sample={isSample} updating={updating} />
                {quoteStatus === 'error' && <p className="ck-warning" role="alert">We couldn’t check prices and stock. <button type="button" className="ck-link-button" onClick={refresh}>Try again</button></p>}
                {!quote.valid && confirmed && <p className="ck-warning" role="alert">Your cart changed and needs attention. <a href={cartHref()}>Return to your cart</a> to fix it.</p>}
                {!ready && quote.valid && <p className="ck-warning" role="alert">Some details are missing. Complete the steps above.</p>}
                {failure && <p className="ck-warning" role="alert">{failure}</p>}
                <Button size="lg" block onClick={place} loading={placing} disabled={!ready || !quote.valid || !confirmed || placing}>
                  {method?.kind === 'hosted' ? 'Place order and pay' : 'Place order'}
                </Button>
                {currentWhatsApp() && <p className="ck-muted">WhatsApp opens after you place the order, with your order written as a message to ZEEDAT. Press send there.</p>}
                <p className="ck-secure"><Lock size={14} aria-hidden="true" />The amount you pay is confirmed by ZEEDAT before any payment is taken.</p>
              </div>
            </CheckoutStep>
          </div>

          <aside className="ck-aside ck-aside--sticky" aria-labelledby="checkout-summary-title">
            <div className="ck-panel">
              <h2 className="ck-panel__title" id="checkout-summary-title">Order summary</h2>
              {summary}
            </div>
          </aside>
        </div>
      </Container>
    </div>
  );
}
