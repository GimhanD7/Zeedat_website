/*
 * Checkout boundary. Delivery and payment choices come with the site's content
 * (store/siteStore.js); the order goes to POST /checkout/orders, which prices
 * the cart again, takes the stock and stores the order in one transaction.
 *
 * The request carries ids, quantities, contact, fulfilment and the chosen
 * method, never card data. `expectedTotal` is what the shopper saw: the server
 * never charges it, it only refuses the order when its own total differs.
 * With sample data placeOrder() simulates the server and nothing is sent.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { siteContent } from '../store/siteStore.js';
import { simulate } from '../utils/simulate.js';
import { COUNTRY, normalizeSriLankanPhone, provinceOf } from '../config/sriLanka.js';
import { hasErrors, rules, validate } from '../utils/validation.js';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { apiRequest } from './apiClient.js';
import { quoteCart, toRequestItems } from './cartService.js';
import { isHostedMethod } from './paymentService.js';
import { getProductById } from './productService.js';

const SAMPLE_DELAY_MS = 600;
const CONFIRMATION_KEY = 'zeedat.order-confirmations.v1';
const KEEP_CONFIRMATIONS = 3;

const NOT_LOADED = { fulfilment: [], payment: [], acceptingOrders: true };
export const getCheckoutConfig = () => siteContent().checkout || NOT_LOADED;
export const findFulfilment = id => getCheckoutConfig().fulfilment.find(option => option.id === id) || null;
export const findPaymentMethod = id => getCheckoutConfig().payment.find(method => method.id === id) || null;
export const paymentMethodsFor = fulfilment => getCheckoutConfig().payment.filter(method => method.fulfilment.includes(fulfilment));

/* ---------- Validation (one function per checkout step) ---------- */

export const validateContact = contact => validate({
  name: [rules.name('your full name')],
  email: [rules.email()],
  phone: [rules.phone()],
}, contact || {});

export const validateAddress = address => validate({
  recipient: [rules.name('the recipient’s name')],
  line1: [rules.required('the house number and street'), rules.maxLength(120, 'the street address')],
  line2: [rules.maxLength(120, 'the second address line')],
  city: [rules.required('a city or town'), rules.maxLength(60, 'the city')],
  district: [rules.district()],
  postalCode: [rules.postalCode({ optional: true })],
  notes: [rules.maxLength(200, 'delivery notes')],
}, address || {});

export function validatePayment(methodId, fulfilment) {
  if (!findFulfilment(fulfilment)) return { fulfilment: 'Choose delivery or store pickup.' };
  const method = findPaymentMethod(methodId);
  if (!method) return { paymentMethod: 'Choose how you’d like to pay.' };
  if (!method.fulfilment.includes(fulfilment)) return { paymentMethod: `${method.label} isn’t available with ${findFulfilment(fulfilment).label.toLowerCase()}. Choose another way to pay.` };
  return {};
}

/** All checks for a checkout draft: { contact, address, payment } errors (empty objects when fine). */
export function validateCheckout({ contact, fulfilment, address, paymentMethod }) {
  return {
    contact: validateContact(contact),
    address: findFulfilment(fulfilment)?.requiresAddress ? validateAddress(address) : {},
    payment: validatePayment(paymentMethod, fulfilment),
  };
}

export const checkoutIsValid = errors => !hasErrors(errors.contact) && !hasErrors(errors.address) && !hasErrors(errors.payment);

/* ---------- Order request ---------- */

const clean = value => String(value ?? '').trim();

/** The order as the sample server reads it. Throws when the cart or details are not valid. */
export function buildOrderRequest({ items, checkout, coupon = '', quote = quoteCart(items, { coupon, delivery: checkout.fulfilment }) }) {
  const errors = validateCheckout(checkout);
  if (!checkoutIsValid(errors)) throw new Error('Check your details before placing the order.');
  if (!quote.valid) throw new Error('Your cart needs attention before you can place the order.');
  const delivery = findFulfilment(checkout.fulfilment).requiresAddress;
  const { address = {} } = checkout;
  return {
    currency: quote.currency,
    items: quote.lines.map(line => ({ productId: line.productId, variantId: line.variant.id, quantity: line.quantity })),
    customer: {
      type: checkout.customerId ? 'account' : 'guest',
      customerId: checkout.customerId || null,
      name: clean(checkout.contact.name),
      email: clean(checkout.contact.email).toLowerCase(),
      phone: normalizeSriLankanPhone(checkout.contact.phone),
    },
    fulfilment: {
      method: checkout.fulfilment,
      address: delivery ? {
        recipient: clean(address.recipient), line1: clean(address.line1), line2: clean(address.line2) || null,
        city: clean(address.city), district: address.district, province: provinceOf(address.district),
        postalCode: clean(address.postalCode) || null, country: COUNTRY.code, notes: clean(address.notes) || null,
      } : null,
    },
    paymentMethod: checkout.paymentMethod,
    discountCode: quote.discountCode,
  };
}

const reference = () => `SAMPLE-${(globalThis.crypto?.randomUUID?.() || Math.random().toString(16).slice(2)).replace(/-/g, '').slice(0, 8).toUpperCase()}`;

/** Sample data only: nothing is sent, stored on a server or emailed. */
function simulateOrder({ items, checkout, coupon = '' }, signal) {
  const request = buildOrderRequest({ items, checkout, coupon });
  const method = findPaymentMethod(request.paymentMethod);
  return simulate(() => ({
    reference: reference(),
    createdAt: new Date().toISOString(),
    status: isHostedMethod(method) ? 'awaiting-payment' : 'received',
    isSample: true,
    request,
    quote: quoteCart(items, { coupon, delivery: checkout.fulfilment }),
    // Live mode: { type: 'redirect', url } from the server's payment session.
    payment: isHostedMethod(method) ? { type: 'redirect', url: null } : { type: 'none' },
  }), SAMPLE_DELAY_MS, signal);
}

function newKey() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');
}
// The same order keeps its key until it is stored, so trying again after a lost answer can't create a second order.
let attempt = { fingerprint: null, key: null };

/**
 * Places the order. Resolves { reference, createdAt, status, isSample, request,
 * quote, payment }; `quote` holds the stored lines and totals. Rejects with an
 * ApiError: 'cart-changed' and 'price-changed' mean the shopper must look at
 * the cart again.
 */
export async function placeOrder({ items, checkout, coupon = '', quote }, { signal } = {}) {
  if (SAMPLE_MODE) return simulateOrder({ items, checkout, coupon }, signal);
  const request = buildOrderRequest({ items, checkout, quote });
  const { name, email, phone } = request.customer;
  const body = {
    items: toRequestItems(request.items), customer: { name, email, phone }, fulfilment: request.fulfilment,
    paymentMethod: request.paymentMethod, discountCode: request.discountCode, expectedTotal: quote.total,
  };
  const fingerprint = JSON.stringify(body);
  if (attempt.fingerprint !== fingerprint) attempt = { fingerprint, key: newKey() };
  const receipt = await apiRequest('/checkout/orders', { method: 'POST', body, headers: { 'Idempotency-Key': attempt.key }, signal });
  attempt = { fingerprint: null, key: null };
  return {
    reference: receipt.reference, createdAt: receipt.createdAt, status: receipt.status, isSample: receipt.isSample, payment: receipt.payment, request,
    quote: { ...receipt.totals, lines: receipt.lines.map(line => ({ key: line.id, productId: line.productId, product: { name: line.name, slug: getProductById(line.productId)?.slug || null }, label: line.option, quantity: line.quantity, unitPrice: line.unitPrice, total: line.total })) },
  };
}

/* ---------- Confirmation (this tab only) ---------- */

/**
 * The confirmation page's data, kept in sessionStorage for this tab so a
 * refresh still shows it. Deliberately minimal: no street address, phone or
 * email, and nothing in localStorage.
 */
export function toConfirmation(order, { paymentStatus }) {
  const { request, quote } = order;
  const method = findPaymentMethod(request.paymentMethod);
  const fulfilment = findFulfilment(request.fulfilment.method);
  return {
    reference: order.reference,
    createdAt: order.createdAt,
    isSample: order.isSample,
    status: paymentStatus === 'simulated' ? 'received' : order.status,
    paymentStatus,
    firstName: request.customer.name.split(/\s+/)[0],
    fulfilment: { id: fulfilment.id, label: fulfilment.label, area: request.fulfilment.address ? `${request.fulfilment.address.city}, ${request.fulfilment.address.district}` : null },
    payment: { id: method.id, label: method.label, kind: method.kind },
    lines: quote.lines.map(line => ({ key: line.key, productId: line.productId, name: line.product.name, slug: line.product.slug, option: line.label, quantity: line.quantity, unitPrice: line.unitPrice, total: line.total })),
    totals: { subtotal: quote.subtotal, discount: quote.discount, discountLabel: quote.discountLabel, deliveryFee: quote.deliveryFee, total: quote.total, currency: quote.currency, feesPending: quote.feesPending },
  };
}

export function saveConfirmation(confirmation) {
  const list = loadJSON(CONFIRMATION_KEY, [], 'session');
  const others = Array.isArray(list) ? list.filter(item => item?.reference !== confirmation.reference) : [];
  saveJSON(CONFIRMATION_KEY, [confirmation, ...others].slice(0, KEEP_CONFIRMATIONS), 'session');
}

export function loadConfirmation(ref) {
  const list = loadJSON(CONFIRMATION_KEY, [], 'session');
  return (Array.isArray(list) && list.find(item => item?.reference === ref)) || null;
}
