import { cx } from '../../utils/cx.js';

const variants = ['neutral', 'outline', 'dark', 'accent', 'promo'];

/**
 * Short labels. `accent` (yellow) for highlights such as "New"; `promo`
 * (orange) only for genuine, verified promotions. `status` adds a dot.
 */
export function Badge({ variant = 'neutral', status = false, className, children, ...props }) {
  return <span className={cx('zd-badge', `zd-badge--${variants.includes(variant) ? variant : 'neutral'}`, status && 'zd-badge--status', className)} {...props}>{children}</span>;
}

/** Campaign label for imagery and banners. Use at most once per view. */
export function PromoTag({ className, children, ...props }) {
  return <span className={cx('zd-promo-tag', className)} {...props}>{children}</span>;
}
