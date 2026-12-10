import { cx } from '../../utils/cx.js';
import { number } from '../format.js';

/** Status text with a mark that differs in shape, so it never depends on colour. tone: 'active' | 'done' | 'stopped' | 'idle'. */
export function Status({ tone = 'active', children }) {
  return <span className={cx('ad-status', `ad-status--${tone}`)}>{children}</span>;
}
export const orderTone = status => (status === 'cancelled' ? 'stopped' : ['delivered', 'collected'].includes(status) ? 'done' : 'active');
export const repairTone = status => (status === 'cancelled' ? 'stopped' : status === 'completed' ? 'done' : 'active');
export const paymentTone = status => ({ paid: 'done', 'not-charged': 'idle', 'refund-requested': 'stopped' }[status] || 'active');
export const productTone = status => ({ published: 'done', draft: 'active' }[status] || 'idle');
export const stockTone = state => ({ in: 'done', low: 'active' }[state] || 'stopped');

/** A short row of plain figures. items: [[label, number]]. */
export function Figures({ items }) {
  return <dl className="ad-figures">{items.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{typeof value === 'number' ? number(value) : value}</dd></div>)}</dl>;
}

/** Label and value pairs. items: [[label, node]]; empty values show `empty`. */
export function Facts({ items, empty = 'Not recorded' }) {
  return <dl className="ad-facts">{items.filter(Boolean).map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value || <span className="ad-muted">{empty}</span>}</dd></div>)}</dl>;
}
