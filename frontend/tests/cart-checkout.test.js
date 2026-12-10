import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanCart, useCartStore } from '../src/store/cartStore.js';
import { CHECKOUT_STEPS, useCheckoutStore } from '../src/store/checkoutStore.js';
import { quoteCart, resolveCartLine } from '../src/services/cartService.js';
import { checkDiscountCode, findDiscount, normalizeCode } from '../src/services/discountService.js';
import {
  buildOrderRequest, checkoutIsValid, getCheckoutConfig, loadConfirmation, paymentMethodsFor, placeOrder, saveConfirmation,
  toConfirmation, validateAddress, validateCheckout, validateContact, validatePayment,
} from '../src/services/checkoutService.js';
import { PAYMENT_GATEWAY, readPaymentReturn, startPayment } from '../src/services/paymentService.js';
import { getProductById } from '../src/services/productService.js';
import { DISTRICTS, PROVINCES, isSriLankanMobile, normalizeSriLankanPhone, provinceOf } from '../src/config/sriLanka.js';
import { checkoutHref, orderConfirmationHref, readRoute } from '../src/utils/routes.js';
import { openWhatsApp, whatsappOrderHref } from '../src/utils/whatsapp.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const variantId = 's-001-graphite-256-gb';
const line = { productId: 's-001', variantId, quantity: 2 };
const contact = { name: 'Sample Shopper', email: 'shopper@example.com', phone: '077 123 4567' };
const address = { recipient: 'Sample Shopper', line1: '12 Sample Road', line2: '', city: 'Sample Town', district: 'Colombo', postalCode: '10100', notes: '' };
const checkout = { contact, fulfilment: 'delivery', address, paymentMethod: 'card' };

/* ---------- Cart store and pricing ---------- */

test('cart migration sanitises records, merges duplicates and never stores supplied prices', () => {
  const cleaned = cleanCart([line, { ...line, quantity: 3, price: 1 }, null, { ...line, quantity: Infinity }]);
  assert.equal(cleaned.length, 1);
  assert.equal(cleaned[0].quantity, 5);
  assert.equal('price' in cleaned[0], false);
  assert.deepEqual(cleanCart({}), []);
  const legacy = cleanCart([{ productId: 's-001', option: 'Graphite', quantity: 1 }]);
  assert.equal(quoteCart(legacy).valid, false, 'a legacy line without a variant must be fixed before checkout');
});

test('quote rejects missing products, wrong variants, unavailable stock and bad quantities', () => {
  for (const item of [{ ...line, productId: 'missing' }, { ...line, variantId: 'wrong' }, { ...line, variantId: null }, { ...line, quantity: 11 }, { ...line, quantity: -1 }]) {
    const quote = quoteCart([item]);
    assert.equal(quote.valid, false);
    assert.ok(quote.lines[0].issue, 'each problem explains itself');
  }
  const unavailable = getProductById('s-001').variants.find(item => item.availability === 'out-of-stock');
  assert.equal(quoteCart([{ ...line, variantId: unavailable.id }]).valid, false);
  const product = getProductById('s-001');
  const lookup = () => ({ ...product, variants: product.variants.map(item => ({ ...item, stockQuantity: 1 })) });
  assert.equal(resolveCartLine(line, lookup).valid, false);
  assert.equal(resolveCartLine({ ...line, quantity: 1 }, lookup).valid, true);
});

test('quote: LKR subtotal from catalogue prices, sample discount, unknown delivery fee, always provisional', () => {
  const price = getProductById('s-001').variants.find(item => item.id === variantId).price;
  const quote = quoteCart([{ ...line, price: 1 }], { coupon: 'demo10' });
  assert.equal(quote.subtotal, price * 2, 'a price stored on the line is ignored');
  assert.equal(quote.itemCount, 2);
  assert.equal(quote.discount, Math.round(quote.subtotal * 10) / 100);
  assert.equal(quote.discountCode, 'DEMO10');
  assert.equal(quote.total, quote.subtotal - quote.discount);
  assert.equal(quote.deliveryFee, null);
  assert.equal(quote.currency, 'LKR');
  assert.equal(quote.provisional, true);
  assert.equal(quote.feesPending, true);
  assert.equal(quoteCart([line], { coupon: 'INVALID' }).discount, 0);
  assert.equal(quoteCart([]).valid, false);
});

test('cart store: eligibility, variant merge in place, quantity limits, remove and undo', () => {
  const store = useCartStore.getState();
  store.clear();
  assert.equal(store.addItem('s-001').added, 0, 'a product with options needs a variant');
  assert.equal(store.addItem('s-001', { variantId: 'invalid' }).added, 0);
  assert.equal(store.addItem('s-001', { variantId, quantity: Infinity }).added, 0);
  store.addItem('s-001', { variantId, quantity: 2 });
  store.addItem('s-001', { variantId: 's-001-silver-256-gb', quantity: 3 });
  let key = useCartStore.getState().items[0].key;
  assert.equal(store.changeVariant(key, 's-001-silver-256-gb'), true);
  assert.equal(useCartStore.getState().items.length, 1);
  assert.equal(useCartStore.getState().items[0].quantity, 5);
  key = useCartStore.getState().items[0].key;
  store.updateQuantity(key, 99);
  assert.equal(useCartStore.getState().items[0].quantity, 10);
  store.updateQuantity(key, 0);
  assert.equal(useCartStore.getState().items[0].quantity, 10);
  store.addItem('s-001', { variantId, quantity: 1 });
  assert.equal(store.changeVariant(useCartStore.getState().items[1].key, 's-001-silver-256-gb'), false, 'merging past the limit is refused');

  const [first] = useCartStore.getState().items;
  store.removeItem(first.key);
  assert.equal(useCartStore.getState().items.length, 1);
  store.restoreItem(first, 0);
  assert.equal(useCartStore.getState().items[0].key, first.key, 'undo restores the line in place');
  store.restoreItem(first, 0);
  assert.equal(useCartStore.getState().items.length, 2, 'restoring twice does not duplicate');
  assert.ok(useCartStore.getState().items.every(item => !('price' in item)));
  store.clear();
  assert.equal(useCartStore.getState().coupon, '');
});

/* ---------- Discount codes ---------- */

test('discount codes: normalised, checked asynchronously, invalid codes explained, abortable', async () => {
  assert.equal(normalizeCode(' demo 10 '), 'DEMO10');
  assert.equal(findDiscount('demo10').code, 'DEMO10');
  assert.equal(findDiscount(''), null);
  assert.deepEqual(await checkDiscountCode('demo10'), { valid: true, code: 'DEMO10', label: 'Sample discount (10%)' });
  assert.match((await checkDiscountCode('NOPE')).message, /isn’t a valid code/);
  assert.match((await checkDiscountCode('a$b')).message, /letters, numbers and dashes/);
  assert.match((await checkDiscountCode('')).message, /Enter a discount code/);
  const controller = new AbortController();
  const pending = checkDiscountCode('DEMO10', { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

/* ---------- Sri Lankan addresses and validation ---------- */

test('Sri Lanka reference data: 9 provinces, 25 districts, phone normalisation', () => {
  assert.equal(PROVINCES.length, 9);
  assert.equal(DISTRICTS.length, 25);
  assert.equal(new Set(DISTRICTS).size, 25);
  assert.equal(provinceOf('Kandy'), 'Central');
  assert.equal(provinceOf('Nowhere'), null);
  assert.equal(normalizeSriLankanPhone('077 123 4567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('+94 (11) 234-5678'), '+94112345678');
  assert.equal(normalizeSriLankanPhone('94771234567'), '+94771234567');
  assert.equal(normalizeSriLankanPhone('12345'), null);
  assert.equal(isSriLankanMobile('0771234567'), true);
  assert.equal(isSriLankanMobile('0112345678'), false);
});

test('checkout validation: contact, Sri Lankan address, payment by fulfilment, meaningful messages', () => {
  assert.deepEqual(validateContact(contact), {});
  const contactErrors = validateContact({ name: ' ', email: 'bad', phone: '123' });
  assert.deepEqual(Object.keys(contactErrors).sort(), ['email', 'name', 'phone']);
  assert.match(contactErrors.phone, /Sri Lankan phone number/);

  assert.deepEqual(validateAddress(address), {});
  assert.deepEqual(validateAddress({ ...address, postalCode: '' }), {}, 'postal code is optional');
  const addressErrors = validateAddress({ ...address, line1: '', city: '', district: 'Atlantis', postalCode: 'ABC' });
  assert.deepEqual(Object.keys(addressErrors).sort(), ['city', 'district', 'line1', 'postalCode']);
  assert.match(addressErrors.postalCode, /5 digits/);

  assert.deepEqual(validatePayment('card', 'delivery'), {});
  assert.deepEqual(validatePayment('pay-at-store', 'pickup'), {});
  assert.match(validatePayment('cash-on-delivery', 'pickup').paymentMethod, /isn’t available with store pickup/);
  assert.ok(validatePayment(null, 'delivery').paymentMethod);
  assert.ok(validatePayment('card', 'drone').fulfilment);

  assert.equal(checkoutIsValid(validateCheckout(checkout)), true);
  const pickup = validateCheckout({ ...checkout, fulfilment: 'pickup', address: {}, paymentMethod: 'pay-at-store' });
  assert.equal(checkoutIsValid(pickup), true, 'pickup needs no address');
});

test('mock checkout config: no confirmed fees, timings or pickup locations are invented', () => {
  const config = getCheckoutConfig();
  assert.equal(config.isSample, true);
  for (const option of config.fulfilment) {
    assert.equal(option.fee, null);
    assert.equal(option.estimate, null);
  }
  assert.equal(config.fulfilment.find(option => option.id === 'pickup').location, null);
  assert.deepEqual(paymentMethodsFor('pickup').map(method => method.id), ['card', 'bank-transfer', 'pay-at-store']);
  assert.ok(config.payment.every(method => ['hosted', 'offline'].includes(method.kind)));
  assert.equal(PAYMENT_GATEWAY.mode, 'mock');
});

/* ---------- Order request, placement and confirmation ---------- */

test('order request carries ids, normalised contact and address, never prices, totals or card data', () => {
  const request = buildOrderRequest({ items: [line], checkout, coupon: 'DEMO10' });
  assert.deepEqual(request.items, [line]);
  assert.equal(request.currency, 'LKR');
  assert.equal(request.customer.type, 'guest');
  assert.equal(request.customer.phone, '+94771234567');
  assert.equal(request.fulfilment.address.province, 'Western');
  assert.equal(request.fulfilment.address.country, 'LK');
  assert.equal(request.discountCode, 'DEMO10');
  const json = JSON.stringify(request);
  assert.doesNotMatch(json, /"(price|unitPrice|total|subtotal|amount|cardNumber|cvv|cvc|expiry)":/i);
  assert.throws(() => buildOrderRequest({ items: [], checkout }), /cart needs attention/);
  assert.throws(() => buildOrderRequest({ items: [line], checkout: { ...checkout, contact: {} } }), /Check your details/);
  assert.equal(buildOrderRequest({ items: [line], checkout: { ...checkout, fulfilment: 'pickup', paymentMethod: 'pay-at-store' } }).fulfilment.address, null);
});

test('a placed order can be sent on WhatsApp: needs a number, carries the order and no contact details', async () => {
  const order = toConfirmation(await placeOrder({ items: [line], checkout: { ...checkout, paymentMethod: 'cash-on-delivery' } }), { paymentStatus: 'not-required' });
  assert.equal(whatsappOrderHref({ number: null, order }), null, 'no number: no button');
  assert.equal(whatsappOrderHref({ number: '94771234567', order: null }), null);
  const href = whatsappOrderHref({ number: '94771234567', order });
  assert.ok(href.startsWith('https://wa.me/94771234567?text='));
  const message = decodeURIComponent(href.split('text=')[1]);
  assert.match(message, /^TEST ORDER/);
  for (const part of [`Order: ${order.reference}`, 'Name: Sample\n', `- 2 x ${order.lines[0].name}`, 'delivery fee to be confirmed', 'Sample Town, Colombo', `Payment: ${order.payment.label}`]) assert.ok(message.includes(part), part);
  assert.match(message, /Total: LKR [\d,]+/);
  assert.doesNotMatch(message, /12 Sample Road|shopper@example|771234567|null|undefined/);
  assert.doesNotMatch(whatsappOrderHref({ number: '94771234567', order: { ...order, isSample: false } }), /TEST/);
  const pickup = decodeURIComponent(whatsappOrderHref({ number: '94771234567', order: { ...order, fulfilment: { id: 'pickup', label: 'Store pickup', area: null } } }));
  assert.doesNotMatch(pickup, /delivery fee/i, 'pickup has no delivery fee');
  const long = decodeURIComponent(whatsappOrderHref({ number: '94771234567', order: { ...order, lines: Array(23).fill(order.lines[0]) } }));
  assert.match(long, /- and 3 more/);
});

test('opening WhatsApp: a new tab without access to this page, and a clear answer when it is blocked', () => {
  const tab = { opener: {} };
  const calls = [];
  assert.equal(openWhatsApp('https://wa.me/94771234567', (...args) => { calls.push(args); return tab; }), true);
  assert.deepEqual(calls, [['https://wa.me/94771234567', '_blank']]);
  assert.equal(tab.opener, null);
  assert.equal(openWhatsApp('https://wa.me/94771234567', () => null), false, 'blocked: the confirmation page has the button');
  assert.equal(openWhatsApp(null, () => assert.fail('no number: nothing opens')), false);
});

test('placing an order: simulated, hosted payment never redirects in mock mode, confirmation keeps no personal address', async () => {
  const order = await placeOrder({ items: [line], checkout });
  assert.match(order.reference, /^SAMPLE-[A-Z0-9]{8}$/);
  assert.equal(order.isSample, true);
  assert.equal(order.status, 'awaiting-payment');
  let navigated = null;
  assert.deepEqual(startPayment(order, { navigate: url => { navigated = url; } }), { status: 'simulated' });
  assert.equal(navigated, null);
  assert.deepEqual(startPayment({ payment: { type: 'none' } }), { status: 'not-required' });

  const confirmation = toConfirmation(order, { paymentStatus: 'simulated' });
  assert.equal(confirmation.firstName, 'Sample');
  assert.equal(confirmation.fulfilment.area, 'Sample Town, Colombo');
  const json = JSON.stringify(confirmation);
  assert.doesNotMatch(json, /12 Sample Road|shopper@example\.com|\+94771234567/, 'no street, email or phone in the tab copy');
  saveConfirmation(confirmation);
  assert.equal(loadConfirmation('SAMPLE-NOTFOUND'), null);

  await assert.rejects(placeOrder({ items: [], checkout }));
  assert.deepEqual(readPaymentReturn('?reference=SAMPLE-ABCD1234'), { reference: 'SAMPLE-ABCD1234' });
  assert.equal(readPaymentReturn('?reference=<script>'), null);
});

test('checkout steps advance, can be edited and reset; drafts are never persisted', () => {
  const store = useCheckoutStore.getState();
  store.reset();
  assert.deepEqual(CHECKOUT_STEPS.map(step => step.id), ['contact', 'fulfilment', 'payment', 'review']);
  store.complete('contact');
  assert.equal(useCheckoutStore.getState().step, 'fulfilment');
  store.prefill({ customerId: 'c-1', contact: { name: 'Account Name', email: 'a@example.com' } });
  store.setContact('phone', '0771234567');
  assert.equal(useCheckoutStore.getState().contact.name, 'Account Name');
  store.setContact('name', 'Typed Name');
  store.prefill({ contact: { name: 'Other' } });
  assert.equal(useCheckoutStore.getState().contact.name, 'Typed Name', 'prefill never overwrites typed values');
  store.complete('fulfilment');
  store.invalidate('fulfilment');
  assert.deepEqual(useCheckoutStore.getState().completed, ['contact']);
  store.reset();
  assert.equal(useCheckoutStore.getState().step, 'contact');
  assert.doesNotMatch(read('../src/store/checkoutStore.js'), /saveJSON|loadJSON|\.setItem\(/);
});

test('routes: cart, checkout, confirmation and payment return', () => {
  assert.deepEqual(readRoute(checkoutHref()), { type: 'checkout' });
  assert.deepEqual(readRoute(orderConfirmationHref('SAMPLE-1234ABCD')), { type: 'order-confirmation', reference: 'SAMPLE-1234ABCD' });
  assert.deepEqual(readRoute('#/checkout/return?reference=SAMPLE-1'), { type: 'order-confirmation', reference: 'SAMPLE-1' });
  assert.deepEqual(readRoute('#/checkout/other'), { type: 'not-found' });
  const app = read('../src/App.jsx');
  for (const path of ['"/cart"', '"/checkout"', '"/checkout/confirmation/:reference"', 'PAYMENT_RETURN_PATH']) assert.ok(app.includes(path), path);
  assert.doesNotMatch(read('../src/components/checkout/CheckoutForms.jsx'), /cc-(number|csc|exp)|label="(Card number|CVV|CVC|Expiry)/i, 'no card fields in the checkout UI');
});
