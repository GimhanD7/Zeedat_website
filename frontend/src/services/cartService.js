/*
 * Cart pricing boundary. The cart store keeps ids and quantities only, so every
 * line is priced again whenever it is shown: first from the loaded catalogue
 * (quoteCart, instant), then by the server (POST /cart/quote, requestQuote),
 * which checks price, stock and discounts. hooks/useCartQuote.js joins the two.
 * Both are PROVISIONAL: placing the order prices everything once more, and only
 * that total counts.
 */
import { apiRequest } from './apiClient.js';
import { getProductById, isProductKnown } from './productService.js';
import { findDiscount } from './discountService.js';
import { isVariantPurchasable, variantLabel } from '../utils/variants.js';

export const MAX_LINE_QUANTITY = 10;
export const CART_CURRENCY = 'LKR';
export const cartKey = (productId, variantId) => `${productId}::${variantId || 'unselected'}`;

/**
 * Resolves a stored line against the catalogue:
 * { ...line, product, variant, limit, eligible (variant can be ordered),
 *   valid (eligible and quantity within limit), label, unitPrice, total, issue }.
 * A product that is still loading has no price and no issue yet.
 */
export function resolveCartLine(line, lookup = getProductById) {
  const product = lookup(line.productId);
  const variant = product?.variants?.find(item => item.id === line.variantId)
    || (!line.variantId && !line.option && product?.variants?.length === 1 ? product.variants[0] : null);
  const limit = Number.isInteger(variant?.stockQuantity) ? Math.max(0, Math.min(MAX_LINE_QUANTITY, variant.stockQuantity)) : MAX_LINE_QUANTITY;
  const eligible = isVariantPurchasable(variant) && variant.currency === CART_CURRENCY && Number.isFinite(variant.price) && variant.price >= 0 && limit > 0;
  const valid = eligible && Number.isInteger(line.quantity) && line.quantity > 0 && line.quantity <= limit;
  return {
    ...line, product, variant, limit, eligible, valid,
    label: variantLabel(product, variant),
    unitPrice: eligible ? variant.price : null,
    total: valid ? Math.round(variant.price * 100) * line.quantity / 100 : null,
    issue: !product && !isProductKnown(line.productId) ? null : !product ? 'This product is no longer available. Remove it to continue.'
      : !variant ? 'Choose an option for this item before checkout.'
        : !eligible ? 'This option can’t be ordered right now. Choose another option or remove it.'
          : !valid ? `Choose a quantity from 1 to ${limit}.` : null,
  };
}

/**
 * Provisional quote: { lines, itemCount, subtotal, discount, discountCode,
 * discountLabel, deliveryFee (null: to be confirmed), total, currency,
 * provisional: true, feesPending, valid }.
 * `total` excludes charges that are not confirmed yet (feesPending).
 */
export function quoteCart(items, { coupon = '', delivery = 'delivery' } = {}) {
  const lines = items.map(line => resolveCartLine(line));
  const subtotal = lines.reduce((sum, line) => sum + (line.total || 0), 0);
  const offer = findDiscount(coupon);
  const discount = offer && subtotal > 0 ? Math.round(subtotal * offer.value) / 100 : 0;
  const deliveryFee = null; // to be confirmed (mocks/checkoutConfig.js)
  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal,
    discount,
    discountCode: offer ? offer.code : null,
    discountLabel: offer ? offer.label : null,
    delivery,
    deliveryFee,
    total: subtotal - discount,
    currency: CART_CURRENCY,
    provisional: true,
    feesPending: deliveryFee === null,
    valid: lines.length > 0 && lines.every(line => line.valid),
  };
}

/** What the server reads from a cart line. */
export const toRequestItems = items => items.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));

/** The server's prices, limits, issues and totals for this cart. */
export const requestQuote = (items, coupon, { signal } = {}) => apiRequest('/cart/quote', { method: 'POST', body: { items: toRequestItems(items), coupon }, signal });

/**
 * Puts the server's answer over the local quote. `current: false` means the
 * cart changed since: lines stay local, and the totals keep the last answer
 * until the next one arrives.
 */
export function applyServerQuote(local, server, { current = true } = {}) {
  const { subtotal, discount, discountCode, discountLabel, couponMessage, deliveryFee, feesPending, total, currency } = server;
  const totals = { subtotal, discount, discountCode, discountLabel, couponMessage, deliveryFee, feesPending, total, currency };
  if (!current) return { ...local, ...totals };
  const answers = new Map(server.lines.map(line => [cartKey(line.productId, line.variantId), line]));
  return {
    ...local,
    ...totals,
    valid: server.valid,
    lines: local.lines.map(line => {
      const answer = answers.get(cartKey(line.productId, line.variantId));
      if (!answer) return line;
      const { limit, unitPrice, total: lineTotal, issue } = answer;
      return { ...line, limit, unitPrice, total: lineTotal, issue, eligible: unitPrice !== null && limit > 0, valid: issue === null };
    }),
  };
}
