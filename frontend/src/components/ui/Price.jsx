import { cx } from '../../utils/cx.js';
import { formatPrice, isDiscounted } from '../../utils/formatPrice.js';

/**
 * Displays a verified price. Unknown amounts render a neutral pending label;
 * never pass placeholder numbers. compareAt only shows when it is higher.
 * `note` adds a short qualifier after the price, e.g. "Sample price" for mock data.
 */
export function Price({ amount, compareAt, currency, locale, pendingLabel = 'Price to be confirmed', note, className }) {
  const current = formatPrice(amount, currency, locale);
  if (!current) return <p className={cx('zd-price', className)}><span className="zd-price__pending">{pendingLabel}</span></p>;
  const sale = isDiscounted(amount, compareAt);
  const previous = sale ? formatPrice(compareAt, currency, locale) : null;
  return (
    <p className={cx('zd-price', className)}>
      <span className={cx('zd-price__current', sale && 'zd-price__current--sale')}>
        {sale && <span className="zd-visually-hidden">Sale price </span>}{current}
      </span>
      {previous && <s className="zd-price__previous"><span className="zd-visually-hidden">Was </span>{previous}</s>}
      {note && <span className="zd-price__note">{note}</span>}
    </p>
  );
}
