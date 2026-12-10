import { formatPrice } from './formatPrice.js';

const MAX_ORDER_LINES = 20; // keeps the link short enough for every browser

/** Click-to-chat link with prefilled lines, or null when no business number is configured. */
function whatsappLink(number, lines) {
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(lines.filter(Boolean).join('\n'))}`;
}

/**
 * WhatsApp click-to-chat link with a prefilled product inquiry, or null when
 * no business number is configured (the page then shows "to be confirmed").
 * @param {{ number: string | null, product: { name: string }, variantLabel?: string | null, sku?: string | null, url?: string | null }} input
 */
export function whatsappInquiryHref({ number, product, variantLabel = null, sku = null, url = null }) {
  if (!product?.name) return null;
  return whatsappLink(number, [
    'Hello ZEEDAT, I have a question about this product:',
    variantLabel ? `${product.name} (${variantLabel})` : product.name,
    sku ? `SKU: ${sku}` : null,
    url,
  ]);
}

/**
 * WhatsApp link that sends a placed order to the store, or null when no
 * business number is configured. `order` is the confirmation copy
 * (services/checkoutService.js): it has no street address, phone or email, so
 * the message can't carry them. The order is already stored on the server;
 * staff work from that record, never from figures in the message.
 */
export function whatsappOrderHref({ number, order }) {
  if (!order?.reference) return null;
  const { lines, totals, fulfilment, payment } = order;
  const price = amount => formatPrice(amount, totals.currency)?.replace(/\u00a0/g, ' ') || 'to be confirmed';
  return whatsappLink(number, [
    order.isSample ? 'TEST ORDER: sample products' : null,
    'Hello ZEEDAT, I’d like to confirm this order request.',
    `Order: ${order.reference}`,
    `Name: ${order.firstName}`,
    ...lines.slice(0, MAX_ORDER_LINES).map(line => `- ${line.quantity} x ${line.name}${line.option ? ` (${line.option})` : ''}${line.total === null ? '' : `: ${price(line.total)}`}`),
    lines.length > MAX_ORDER_LINES ? `- and ${lines.length - MAX_ORDER_LINES} more` : null,
    totals.discount > 0 ? `Discount: ${price(totals.discount)}` : null,
    `Total: ${price(totals.total)}${totals.feesPending ? ` (${fulfilment.area ? 'delivery fee ' : ''}to be confirmed)` : ''}`,
    `${fulfilment.label}${fulfilment.area ? `: ${fulfilment.area}` : ''}`,
    `Payment: ${payment.label}`,
  ]);
}

/**
 * Opens a WhatsApp link in a new tab (the app on phones). Browsers may block
 * this when the server's answer took long, so the page must also offer the
 * link. Returns false when there is no link or it was blocked.
 */
export function openWhatsApp(href, open = (...args) => window.open(...args)) {
  if (!href) return false;
  const tab = open(href, '_blank');
  if (!tab) return false;
  try { tab.opener = null; } catch { /* already on another site */ }
  return true;
}

/** WhatsApp link for general questions (contact page, footer). */
export const whatsappGeneralHref = ({ number }) => whatsappLink(number, ['Hello ZEEDAT, I have a question.']);

/**
 * WhatsApp link for ZEEDAT Care. Only the service name and the repair
 * reference are prefilled, never contact details or the problem description.
 */
export function whatsappSupportHref({ number, service = null, reference = null }) {
  return whatsappLink(number, [
    'Hello ZEEDAT Care, I have a question about a repair.',
    service ? `Service: ${service}` : null,
    reference ? `Reference: ${reference}` : null,
  ]);
}
