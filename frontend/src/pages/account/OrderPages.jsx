import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ChevronRight, Package, Wrench } from 'lucide-react';
import { Button, EmptyState, ErrorState } from '../../components/ui/index.js';
import { AccountLayout } from '../../components/account/AccountShell.jsx';
import { AsyncSection, ProgressTimeline, StatusBadge, formatDate, formatDateTime } from '../../components/account/AccountParts.jsx';
import { RepairDetails } from '../../components/care/CareParts.jsx';
import { OrderTotals } from '../../components/cart/CartComponents.jsx';
import WishlistContent from '../../components/wishlist/WishlistContent.jsx';
import useAsyncData from '../../hooks/useAsyncData.js';
import { ORDER_FILTERS } from '../../config/account.js';
import { getOrder, listOrders, listRepairs } from '../../services/accountService.js';
import { provinceOf } from '../../config/sriLanka.js';
import { formatPrice } from '../../utils/formatPrice.js';
import { accountHref, infoHref, productHref, repairBookingHref, repairsHref, shopHref } from '../../utils/routes.js';
import { timelineProgress } from '../../utils/timeline.js';
import '../../styles/cart.css';
import '../../styles/account.css';
import '../../styles/care.css';

const lkr = value => (value === null ? 'To be confirmed' : formatPrice(value, 'LKR'));

/** One order in a list: reference, date, status, items and a link to details. */
export function OrderRow({ order }) {
  const progress = timelineProgress(order.timeline);
  return (
    <li className="ac-order">
      <div className="ac-order__main">
        <p className="ac-order__ref"><Link to={`/account/orders/${encodeURIComponent(order.reference)}`}>Order {order.reference}</Link></p>
        <p className="ac-muted">Placed {formatDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} · {order.fulfilmentLabel}</p>
        <p className="ac-order__items">{order.lines.map(line => line.name).join(', ')}</p>
      </div>
      <div className="ac-order__side">
        <StatusBadge status={order.status} label={order.statusLabel} />
        <p className="ac-order__total">{lkr(order.totals.total)}<span className="ac-muted"> provisional</span></p>
        {order.status !== 'cancelled' && (
          <div className="ac-progress" role="img" aria-label={`${Math.round(progress * 100)}% of the way through`}>
            <span style={{ width: `${progress * 100}%` }} />
          </div>
        )}
      </div>
      <ChevronRight className="ac-order__chevron" size={20} aria-hidden="true" />
    </li>
  );
}

/* ---------- Order history ---------- */

export function OrdersPage() {
  const state = useAsyncData(listOrders, []);
  const [filter, setFilter] = useState('all');
  const active = ORDER_FILTERS.find(item => item.id === filter);

  return (
    <AccountLayout title="Orders" eyebrow="Your account" description="Orders placed while signed in. Totals are provisional until ZEEDAT confirms them.">
      <AsyncSection state={state} label="orders">
        {orders => {
          if (!orders.length) {
            return (
              <EmptyState icon={<Package size={28} />} headingLevel={2} title="No orders yet" actions={<Button href={shopHref()}>Start shopping</Button>}>
                Orders you place while signed in will appear here with their progress.
              </EmptyState>
            );
          }
          const shown = active?.statuses ? orders.filter(order => active.statuses.includes(order.status)) : orders;
          return (
            <>
              <div className="ac-filters" role="group" aria-label="Show orders">
                {ORDER_FILTERS.map(item => {
                  const total = item.statuses ? orders.filter(order => item.statuses.includes(order.status)).length : orders.length;
                  return (
                    <button key={item.id} type="button" aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
                      {item.label} <span className="ac-filters__count">{total}</span>
                    </button>
                  );
                })}
              </div>
              <p className="zd-visually-hidden" role="status">{shown.length} {shown.length === 1 ? 'order' : 'orders'} shown</p>
              {shown.length
                ? <ul className="ac-orders" aria-label={`${active.label} orders`}>{shown.map(order => <OrderRow key={order.reference} order={order} />)}</ul>
                : <p className="ac-empty-line">No {active.label.toLowerCase()} orders.</p>}
            </>
          );
        }}
      </AsyncSection>
    </AccountLayout>
  );
}

/* ---------- Order details and tracking ---------- */

function AddressBlock({ address }) {
  if (!address) return <p className="ac-muted">Address not available.</p>;
  return (
    <address className="ac-address">
      {address.recipient}<br />
      {address.line1}{address.line2 && <>, {address.line2}</>}<br />
      {address.city}, {address.district} District{provinceOf(address.district) && `, ${provinceOf(address.district)} Province`}{address.postalCode && ` ${address.postalCode}`}<br />
      Sri Lanka
    </address>
  );
}

export function OrderDetailsPage() {
  const { reference } = useParams();
  const state = useAsyncData(() => getOrder(reference), [reference]);
  const order = state.data;

  return (
    <AccountLayout title={order ? `Order ${order.reference}` : 'Order details'} eyebrow="Your account"
      description={order ? `Placed ${formatDateTime(order.createdAt)}` : undefined}
      actions={<Link className="ac-back" to="/account/orders"><ArrowLeft size={16} aria-hidden="true" />All orders</Link>}>
      {state.status === 'error' && state.error?.status === 404 ? (
        <ErrorState title="We couldn’t find that order" actions={<Button href={accountHref('orders')}>Back to orders</Button>}>
          It may belong to another account, or the link may be incorrect.
        </ErrorState>
      ) : (
        <AsyncSection state={state} label="order">
          {view => (
            <div className="ac-detail">
              <section className="ac-card ac-detail__tracking" aria-labelledby="tracking-title">
                <div className="ac-card__head">
                  <h2 className="ac-card__title" id="tracking-title">Order tracking</h2>
                  <StatusBadge status={view.status} label={view.statusLabel} />
                </div>
                <ProgressTimeline steps={view.timeline} label={`Progress of order ${view.reference}`} />
                <p className="ac-muted ac-small">Times are shown in Sri Lanka time. Delivery estimates and courier tracking are to be confirmed.</p>
              </section>

              <section className="ac-card" aria-labelledby="items-title">
                <h2 className="ac-card__title" id="items-title">Items</h2>
                <ul className="ac-lines">
                  {view.lines.map(line => (
                    <li key={line.key}>
                      <div>
                        <p className="ac-lines__name">{line.product?.slug ? <a href={productHref(line.product.slug)}>{line.name}</a> : line.name}</p>
                        <p className="ac-muted ac-small">{line.option && `${line.option} · `}Qty {line.quantity}{line.unitPrice !== null && ` · ${lkr(line.unitPrice)} each${view.isSample ? ' (sample price)' : ''}`}</p>
                      </div>
                      <p className="ac-lines__total">{lkr(line.total)}</p>
                    </li>
                  ))}
                </ul>
                <OrderTotals totals={view.totals} itemCount={view.itemCount} fulfilmentLabel={view.fulfilmentLabel} sample={view.isSample} />
              </section>

              <div className="ac-detail__grid">
                <section className="ac-card" aria-labelledby="fulfilment-title">
                  <h2 className="ac-card__title" id="fulfilment-title">{view.fulfilmentLabel}</h2>
                  {view.fulfilment === 'pickup' ? <p>Pickup store to be confirmed.</p> : <AddressBlock address={view.address} />}
                </section>
                <section className="ac-card" aria-labelledby="payment-title">
                  <h2 className="ac-card__title" id="payment-title">Payment</h2>
                  <p>{view.paymentLabel}</p>
                  <p className="ac-muted ac-small">Payment status is confirmed by ZEEDAT.</p>
                </section>
              </div>
              <p className="ac-muted ac-small">Need help with this order? <a className="zd-link" href={infoHref('contact', { topic: 'order' })}>Contact us</a> and quote the order reference.</p>
            </div>
          )}
        </AsyncSection>
      )}
    </AccountLayout>
  );
}

/* ---------- Repairs ---------- */

/** Service history: open requests first, then finished ones (collapsed). */
export function RepairsPage() {
  const state = useAsyncData(listRepairs, []);
  return (
    <AccountLayout title="Service history" eyebrow="Your account" description="Your ZEEDAT Care requests and their progress."
      actions={<Button size="sm" variant="outline" href={repairBookingHref()} iconStart={<Wrench size={16} aria-hidden="true" />}>Request a service</Button>}>
      <AsyncSection state={state} label="service history">
        {repairs => (repairs.length ? (
          [['Open requests', repairs.filter(repair => repair.open)], ['Past requests', repairs.filter(repair => !repair.open)]].map(([title, list]) => list.length > 0 && (
            <section key={title} className="ac-section">
              <h2 className="ac-section__title">{title}</h2>
              <ul className="ac-repairs">
                {list.map(repair => (
                  <li key={repair.reference} className="ac-card">
                    <div className="ac-card__head">
                      <div>
                        <h3 className="ac-card__title">{repair.device}</h3>
                        <p className="ac-muted ac-small">{repair.reference} · received {formatDate(repair.createdAt)}</p>
                      </div>
                      <StatusBadge status={repair.status} label={repair.statusLabel} />
                    </div>
                    <details className="ac-disclosure" open={repair.open}>
                      <summary>Details and progress<span className="zd-visually-hidden"> of {repair.reference}</span></summary>
                      <RepairDetails repair={repair} />
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <EmptyState icon={<Wrench size={28} />} headingLevel={2} title="No service requests yet" actions={<Button href={repairsHref()}>About ZEEDAT Care</Button>}>
            Requests you send while signed in will appear here so you can follow their progress.
          </EmptyState>
        ))}
      </AsyncSection>
    </AccountLayout>
  );
}

/* ---------- Wishlist in the dashboard ---------- */

export function AccountWishlistPage() {
  return (
    <AccountLayout title="Wishlist" eyebrow="Your account" description="Saved in your account, so it’s here on every device you sign in on.">
      <WishlistContent onCleared={() => document.getElementById('page-title')?.focus({ preventScroll: true })} />
    </AccountLayout>
  );
}
