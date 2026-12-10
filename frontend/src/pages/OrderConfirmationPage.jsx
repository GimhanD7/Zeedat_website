import { useEffect } from 'react';
import { useLocation, useParams } from 'react-router';
import { CircleCheck, Info, MessageCircle } from 'lucide-react';
import { Button, Container, EmptyState, Eyebrow } from '../components/ui/index.js';
import { OrderTotals } from '../components/cart/CartComponents.jsx';
import { SAMPLE_MODE } from '../config/dataSource.js';
import { loadConfirmation } from '../services/checkoutService.js';
import { currentWhatsApp } from '../services/companyService.js';
import { readPaymentReturn } from '../services/paymentService.js';
import { formatPrice } from '../utils/formatPrice.js';
import { accountHref, productHref, shopHref } from '../utils/routes.js';
import { whatsappOrderHref } from '../utils/whatsapp.js';
import { useAuthStore } from '../store/authStore.js';
import '../styles/cart.css';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';
const formatDate = iso => new Intl.DateTimeFormat('en-LK', { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso));

const PAYMENT_TEXT = {
  simulated: 'Preview: card payment is simulated. No payment page opened and nothing was charged.',
  'not-required': 'Nothing to pay online. Payment instructions are confirmed with your order.',
};

/**
 * #/checkout/confirmation/:reference, and #/checkout/return?reference=...
 * (where a hosted payment provider will send the shopper back). The details are
 * the server's receipt, kept in this tab's sessionStorage. Once a payment
 * provider is connected, the payment outcome comes from the server, never from
 * the return URL.
 */
export default function OrderConfirmationPage() {
  const params = useParams();
  const location = useLocation();
  const reference = params.reference || readPaymentReturn(location.search)?.reference || null;
  const order = reference ? loadConfirmation(reference) : null;
  const signedIn = useAuthStore(state => state.status === 'signed-in');

  useEffect(() => {
    document.title = order ? `Order ${order.reference} | ZEEDAT` : 'Order confirmation | ZEEDAT';
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return () => { document.title = SITE_TITLE; };
  }, [order]);

  if (!order) {
    return (
      <div className="ck-page">
        <Container>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Order confirmation</h1>
          <EmptyState icon={<Info size={28} />} headingLevel={2} title="We can’t show this order here"
            actions={<><Button href={accountHref('orders')}>My orders</Button><Button href={shopHref()} variant="outline">Continue shopping</Button></>}>
            Confirmations are only kept in the browser tab where the order was placed. Signed-in customers can find orders in their account.
          </EmptyState>
        </Container>
      </div>
    );
  }

  const { totals } = order;
  const whatsappHref = whatsappOrderHref({ number: currentWhatsApp(), order });
  return (
    <div className="ck-page">
      <Container>
        <header className="ck-confirm">
          <CircleCheck size={40} aria-hidden="true" className="ck-confirm__icon" />
          <Eyebrow>Order {order.status === 'received' ? 'received' : 'placed'}</Eyebrow>
          <h1 className="ck-head__title" id="page-title" tabIndex={-1}>Thank you, {order.firstName}</h1>
          <p className="ck-confirm__ref">Order reference <strong>{order.reference}</strong></p>
          <p className="ck-head__lede">Placed {formatDate(order.createdAt)}. Keep this reference for any questions about your order.</p>
          {order.isSample && <p className="ck-preview" role="note">{SAMPLE_MODE ? 'Preview order: nothing was sent to ZEEDAT and no payment was taken.' : 'Test order for sample products: nothing is delivered and no payment was taken.'} This is not a receipt.</p>}
        </header>

        <div className="ck-layout">
          <div className="ck-main">
            {whatsappHref && (
              <section className="ck-panel ck-whatsapp" aria-labelledby="whatsapp-title">
                <h2 className="ck-panel__title" id="whatsapp-title">Send your order on WhatsApp</h2>
                <p>Your order is saved. Press send in WhatsApp so our team gets your message. If WhatsApp didn’t open, use this button.</p>
                <Button size="lg" href={whatsappHref} target="_blank" rel="noopener noreferrer" iconStart={<MessageCircle size={20} aria-hidden="true" />}>
                  Send order on WhatsApp<span className="zd-visually-hidden"> (opens WhatsApp)</span>
                </Button>
              </section>
            )}

            <section className="ck-panel" aria-labelledby="next-title">
              <h2 className="ck-panel__title" id="next-title">What happens next</h2>
              <ol className="ck-next">
                <li><strong>Order check.</strong> ZEEDAT confirms prices, stock and the final amount.</li>
                <li><strong>Payment.</strong> {order.payment.label}. {PAYMENT_TEXT[order.paymentStatus] || ''}</li>
                <li><strong>{order.fulfilment.label}.</strong> {order.fulfilment.area ? `To ${order.fulfilment.area}. ` : ''}Timing is to be confirmed.</li>
              </ol>
            </section>

            <section className="ck-panel" aria-labelledby="items-title">
              <h2 className="ck-panel__title" id="items-title">Items</h2>
              <ul className="ck-confirm__lines">
                {order.lines.map(line => (
                  <li key={line.key}>
                    <span>
                      {line.slug ? <a href={productHref(line.slug)}>{line.name}</a> : line.name}
                      {line.option && <span className="ck-muted"> · {line.option}</span>}
                      <span className="ck-muted"> × {line.quantity}</span>
                    </span>
                    <span>{line.total === null ? '—' : formatPrice(line.total, totals.currency)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="ck-aside">
            <div className="ck-panel">
              <h2 className="ck-panel__title">Summary</h2>
              <OrderTotals totals={totals} fulfilmentLabel={order.fulfilment.label} sample={order.isSample} />
              <div className="ck-confirm__actions">
                <Button href={shopHref()} variant={whatsappHref ? 'outline' : 'primary'} block>Continue shopping</Button>
                {signedIn
                  ? <Button href={accountHref('orders')} variant="outline" block>View my orders</Button>
                  : <Button href={accountHref('register')} variant="outline" block>Create an account to track orders</Button>}
              </div>
            </div>
          </aside>
        </div>
      </Container>
    </div>
  );
}
