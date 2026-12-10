import { formatPrice } from '../utils/formatPrice.js';

const FULFILMENT = { delivery: 'Delivery', pickup: 'Store pickup' };
export const fulfilmentLabel = id => FULFILMENT[id] || id;
export const money = value => formatPrice(value, 'LKR');
export const number = value => new Intl.NumberFormat('en').format(value);
/** The amounts under an order, in order: [{ label, value, total }]. The server worked them out; nothing is added up here. */
export function orderTotals(order) {
  const { subtotal = order.total, discount = 0, discountLabel, deliveryFee = null } = order.totals || {};
  const fee = deliveryFee === null ? (order.fulfilment === 'pickup' ? 'Not needed' : 'Fee to be confirmed') : money(deliveryFee);
  return [
    ...(discount ? [{ label: 'Items', value: money(subtotal) }, { label: `Discount${discountLabel ? ` (${discountLabel})` : ''}`, value: `−${money(discount)}` }] : []),
    { label: 'Delivery', value: fee },
    { label: deliveryFee === null && order.fulfilment === 'delivery' ? 'Total, before delivery' : 'Total', value: money(order.total), total: true },
  ];
}
export const plural = (count, one, many = `${one}s`) => `${number(count)} ${count === 1 ? one : many}`;
/** Period choices for order and repair lists (days back from today). */
export const PERIODS = [
  { value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }, { value: '90', label: 'Last 90 days' }, { value: '365', label: 'Last 12 months' },
];
export const addressLines = address => [address.line1, address.line2, address.city, `${address.district} District`, address.postalCode].filter(Boolean);
