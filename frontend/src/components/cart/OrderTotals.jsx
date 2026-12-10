import { formatPrice } from '../../utils/formatPrice.js';
import { cx } from '../../utils/cx.js';

/**
 * Order summary figures. Every total is PROVISIONAL: prices, discounts, stock
 * and delivery charges are confirmed by ZEEDAT's server before payment.
 * `totals` is a quote from quoteCart (or a saved confirmation's totals);
 * `sample` says the prices are illustrative; `updating` dims the figures while
 * the server works out new ones. `fulfilmentLabel` names the delivery row ('Delivery' or 'Store pickup').
 */
export default function OrderTotals({ totals, itemCount, fulfilmentLabel = 'Delivery', sample = false, updating = false, className }) {
  const lkr = value => formatPrice(value, totals.currency || 'LKR');
  return (
    <div className={cx('ck-totals', updating && 'is-updating', className)} aria-busy={updating || undefined}>
      <dl>
        <div>
          <dt>Subtotal{typeof itemCount === 'number' && <span className="ck-muted"> ({itemCount} {itemCount === 1 ? 'item' : 'items'})</span>}</dt>
          <dd>{lkr(totals.subtotal)}</dd>
        </div>
        {totals.discount > 0 && (
          <div className="ck-totals__discount">
            <dt>{totals.discountLabel || 'Discount'}</dt>
            <dd>−{lkr(totals.discount)}</dd>
          </div>
        )}
        <div>
          <dt>{fulfilmentLabel}</dt>
          <dd className="ck-muted">{totals.deliveryFee === null || totals.deliveryFee === undefined ? 'To be confirmed' : lkr(totals.deliveryFee)}</dd>
        </div>
        <div className="ck-totals__total">
          <dt>Provisional total</dt>
          <dd>{lkr(totals.total)}</dd>
        </div>
      </dl>
      <p className="ck-totals__note">
        {sample && 'Sample prices. '}
        {totals.feesPending !== false && 'Delivery charges are not included. '}
        ZEEDAT confirms prices, stock, discounts and the final amount before any payment is taken.
      </p>
    </div>
  );
}
