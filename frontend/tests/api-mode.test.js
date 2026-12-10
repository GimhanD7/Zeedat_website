/* The services with the API as data source (VITE_DATA_SOURCE=api), against a stand-in server. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeApi } from './support/fakeApi.js';

process.env.VITE_DATA_SOURCE = 'api';
const memory = new Map();
globalThis.localStorage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };

const { SAMPLE_MODE } = await import('../src/config/dataSource.js');
const { loadSite } = await import('../src/services/siteService.js');
const { findCategory, navCategories } = await import('../src/config/navigation.js');
const { getSpecFilters } = await import('../src/config/catalogue.js');
const { useSiteStore } = await import('../src/store/siteStore.js');
const { useProductStore } = await import('../src/store/productStore.js');
const products = await import('../src/services/productService.js');
const { getCatalogue } = await import('../src/services/catalogueService.js');
const { getBrands, loadBrand } = await import('../src/services/brandService.js');
const { getHomepageContent } = await import('../src/services/homepageService.js');
const cart = await import('../src/services/cartService.js');
const { checkDiscountCode } = await import('../src/services/discountService.js');
const { placeOrder, toConfirmation } = await import('../src/services/checkoutService.js');
const { useCartStore } = await import('../src/store/cartStore.js');
const { useWishlistStore } = await import('../src/store/wishlistStore.js');
const { useAuthStore } = await import('../src/store/authStore.js');
const { toOrderView } = await import('../src/services/accountService.js');
const { flushAccountLists, startAccountSync } = await import('../src/services/accountSync.js');

const product = (id, extra = {}) => ({
  id, slug: `product-${id}`, name: `Product ${id}`, category: 'phones', subcategory: 'android', tags: [], brand: 'acme', price: 1000, compareAt: null, currency: 'LKR',
  availability: 'in-stock', specs: {}, popularity: 1, image: null, isSample: false, variantAxes: [],
  variants: [{ id: `${id}0`, sku: `SKU-${id}`, options: {}, specs: {}, price: 1000, compareAt: null, currency: 'LKR', availability: 'in-stock', stockQuantity: 3 }], ...extra,
});
const checkoutConfig = {
  isSample: false, acceptingOrders: true, currency: 'LKR',
  fulfilment: [{ id: 'delivery', label: 'Home delivery', fee: null, estimate: null, requiresAddress: true }, { id: 'pickup', label: 'Store pickup', fee: null, estimate: null, requiresAddress: false }],
  payment: [{ id: 'pay-at-store', label: 'Pay at the store', kind: 'offline', description: '', fulfilment: ['pickup'] }],
};
const site = {
  documents: { homepage: { sections: [
    { id: 'a', type: 'featuredProducts', enabled: true, tone: 'light', props: { products: ['1', '404'] } },
    { id: 'b', type: 'productRail', enabled: true, tone: 'light', props: { products: ['404'] } },
    { id: 'c', type: 'newsletter', enabled: true, tone: 'dark', props: {} },
  ] } },
  campaigns: [], brands: [{ slug: 'acme', name: 'Acme', productCount: 2 }, { slug: 'empty', name: 'Empty', productCount: 0 }], checkout: checkoutConfig, isSample: false,
  categories: [{ slug: 'phones', label: 'Phones', template: 'smartphones', groups: [{ title: 'Phones', links: [{ slug: 'android', label: 'Android' }] }] }],
};
const csrf = { 'GET /auth/csrf': { csrfToken: 't' } };
const lookup = { 'GET /products/lookup': request => new URLSearchParams(request.query).get('ids').split(',').filter(id => ['1', '2'].includes(id)).map(id => product(id)) };
const tick = ms => new Promise(resolve => { setTimeout(resolve, ms); });

test('the API is the source, and nothing is listed before it answers', () => {
  assert.equal(SAMPLE_MODE, false);
  assert.deepEqual(useProductStore.getState().records, {});
  assert.deepEqual(useSiteStore.getState().brands, []);
});

test('start-up: a server that is down leaves the defaults; its answer brings categories, brands and checkout', async () => {
  fakeApi({ 'GET /site': () => new Error('down') });
  assert.equal(await loadSite(), false);
  assert.ok(navCategories.length > 1, 'the built-in menu stays');
  fakeApi({ 'GET /site': site });
  assert.equal(await loadSite(), true);
  assert.deepEqual(navCategories.map(item => item.slug), ['phones']);
  assert.ok(findCategory('phones').icon && findCategory('phones').feature.title, 'a category added by staff has an icon and panel');
  assert.ok(getSpecFilters('phones').some(filter => filter.key === 'network'), 'filters follow the category’s template');
  assert.deepEqual(getBrands().map(brand => brand.name), ['Acme'], 'menus show brands with products');
  assert.ok(useSiteStore.getState().documents.navigation, 'documents the answer leaves out keep their default');
});

test('products: looked up once, kept for a minute, and remembered as not listed', async () => {
  const requests = fakeApi(lookup);
  assert.equal(products.isProductKnown('1'), false);
  await Promise.all([products.ensureProducts(['1', '404', 's-001']), products.ensureProducts(['1'])]);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].query, 'ids=1,404', 'an id from the preview is never sent');
  assert.deepEqual(products.getProductsByIds(['1', '404', 's-001']).map(item => [item.id, item.brand, item.category]), [['1', 'Acme', 'Phones']]);
  assert.equal(products.isProductKnown('404'), true);
  await products.ensureProducts(['1', '404']);
  assert.equal(requests.length, 1);
  await products.ensureProducts(['1'], { refresh: true });
  assert.equal(requests.length, 2);
});

test('homepage: products load first, and rows without listed products are left out', async () => {
  fakeApi(lookup);
  assert.deepEqual((await getHomepageContent()).sections.map(section => section.id), ['a', 'c']);
});

test('catalogue, product and brand pages ask the server with the URL’s filters', async () => {
  const state = { brands: ['acme'], availability: [], specs: {}, minPrice: null, maxPrice: null, sort: 'popular', view: 'grid', page: 1 };
  const requests = fakeApi({
    'GET /products': { items: [product('2')], total: 1, scopeTotal: 1, state, specKeys: ['network'], facets: {}, categories: [], subcategories: [] },
    'GET /products/product-2': { product: product('2'), related: [product('1')], accessories: [] },
    'GET /brands/acme': { slug: 'acme', name: 'Acme', productCount: 2, categories: [], products: [product('1')] },
  });
  const result = await getCatalogue({ category: 'phones', sub: 'android', query: 'brand=acme,unknown', search: 'red phone' });
  assert.deepEqual(Object.fromEntries(new URLSearchParams(requests[0].query)), { brand: 'acme,unknown', category: 'phones', sub: 'android', q: 'red phone' });
  assert.equal(result.query, 'brand=acme', 'the canonical query comes from what the server accepted');
  assert.equal(result.items[0].detailHref, '#/products/product-2');
  const detail = await products.getProductDetail('product-2');
  assert.equal(detail.product.subcategoryLabel, 'Android');
  assert.equal(detail.related[0].brand, 'Acme');
  assert.equal(await products.getProductDetail('missing'), null);
  assert.equal((await loadBrand('acme')).products.length, 1);
  assert.equal(await loadBrand('missing'), null);
});

test('cart: the server’s price, limit, issue and totals win over the local figures', async () => {
  const items = [{ key: cart.cartKey('1', '10'), productId: '1', variantId: '10', option: null, quantity: 2 }];
  const local = cart.quoteCart(items);
  assert.equal(local.total, 2000);
  const answer = { lines: [{ productId: '1', variantId: '10', quantity: 2, limit: 1, unitPrice: 900, total: null, issue: 'Only 1 left.' }], subtotal: 0, discount: 0, discountCode: null, discountLabel: null, couponMessage: null, deliveryFee: null, feesPending: true, total: 0, currency: 'LKR', valid: false };
  const merged = cart.applyServerQuote(local, answer);
  assert.deepEqual([merged.lines[0].unitPrice, merged.lines[0].limit, merged.lines[0].issue, merged.lines[0].valid, merged.valid, merged.total], [900, 1, 'Only 1 left.', false, false, 0]);
  const stale = cart.applyServerQuote(local, answer, { current: false });
  assert.equal(stale.lines[0].unitPrice, 1000, 'an answer for an older cart changes no line');
  // A product the server hasn't answered for yet is loading, not missing.
  assert.equal(cart.resolveCartLine({ productId: '77', variantId: '1', quantity: 1 }).issue, null);
  assert.match(cart.resolveCartLine({ productId: '404', variantId: '1', quantity: 1 }).issue, /no longer available/);

  const requests = fakeApi({ ...csrf, 'POST /cart/quote': request => ({ ...answer, ...(request.body.coupon === 'GOOD' ? { discountCode: 'GOOD', discountLabel: 'Offer' } : { couponMessage: 'Not valid.' }) }) });
  assert.deepEqual(await checkDiscountCode(' good ', { items }), { valid: true, code: 'GOOD', label: 'Offer' });
  assert.deepEqual(await checkDiscountCode('bad', { items }), { valid: false, message: 'Not valid.' });
  assert.equal((await checkDiscountCode('no!', { items })).valid, false);
  assert.equal(requests.filter(item => item.path === '/cart/quote').length, 2, 'a malformed code is not sent');
});

test('checkout: the same order keeps one idempotency key, and the confirmation is the server’s receipt', async () => {
  const items = [{ key: cart.cartKey('1', '10'), productId: '1', variantId: '10', option: null, quantity: 1 }];
  const checkout = { contact: { name: 'Test Person', email: 'TEST@example.com', phone: '0771234567' }, fulfilment: 'pickup', address: {}, paymentMethod: 'pay-at-store', customerId: null };
  let down = true;
  const requests = fakeApi({ ...csrf, 'POST /checkout/orders': () => {
    if (down) return new Error('lost');
    return { reference: 'ZD-1', createdAt: '2026-01-01T00:00:00+05:30', status: 'received', isSample: false, payment: { type: 'none' }, lines: [{ id: '9', productId: '1', name: 'Stored name', option: 'Black', quantity: 1, unitPrice: 990, total: 990 }], totals: { subtotal: 990, discount: 0, discountLabel: null, deliveryFee: null, total: 990, currency: 'LKR', feesPending: true } };
  } });
  const order = { items, checkout, quote: cart.quoteCart(items) };
  await assert.rejects(placeOrder(order), error => error.code === 'network');
  down = false;
  const placed = await placeOrder(order);
  const sent = requests.filter(item => item.path === '/checkout/orders');
  assert.equal(sent[0].headers['Idempotency-Key'], sent[1].headers['Idempotency-Key']);
  assert.match(sent[0].headers['Idempotency-Key'], /^[0-9a-f]{32}$/);
  assert.deepEqual(sent[1].body.items, [{ productId: '1', variantId: '10', quantity: 1 }], 'no prices in the lines');
  assert.deepEqual(sent[1].body.customer, { name: 'Test Person', email: 'test@example.com', phone: '+94771234567' });
  assert.equal(sent[1].body.expectedTotal, 1000);
  const confirmation = toConfirmation(placed, { paymentStatus: 'not-required' });
  assert.deepEqual([confirmation.reference, confirmation.lines[0].name, confirmation.totals.total, confirmation.lines[0].slug], ['ZD-1', 'Stored name', 990, 'product-1']);
  await placeOrder(order);
  assert.notEqual(requests.at(-1).headers['Idempotency-Key'], sent[0].headers['Idempotency-Key'], 'ordering the same again is a new order');
});

test('order history shows what was stored with the order, not today’s prices', () => {
  const view = toOrderView({ reference: 'ZD-1', createdAt: '', status: 'placed', fulfilment: 'pickup', paymentMethod: 'pay-at-store', history: [], isSample: false, lines: [{ id: '9', productId: '1', variantId: '10', name: 'Old name', option: null, quantity: 2, unitPrice: 500, total: 1000 }], totals: { subtotal: 1000, discount: 100, total: 900 } });
  assert.deepEqual([view.lines[0].name, view.lines[0].total, view.totals.total, view.isSample], ['Old name', 1000, 900, false]);
});

test('account sync: joins a guest’s lists, saves changes, and clears the device only when the server says so', async () => {
  const user = { id: '7', firstName: 'Test' };
  const server = { cart: [{ productId: '2', variantId: '20', quantity: 1 }], wishlist: [] };
  let online = true;
  const guard = answer => request => (online ? answer(request) : new Error('down'));
  const routes = {
    ...csrf, 'POST /auth/sign-in': { user }, 'POST /auth/sign-out': guard(() => ({ ok: true })),
    ...Object.fromEntries(['cart', 'wishlist'].flatMap(name => [
      [`GET /account/${name}`, guard(() => ({ items: server[name] }))],
      [`PUT /account/${name}`, guard(request => { server[name] = request.body.items; return { items: server[name] }; })],
      [`POST /account/${name}/merge`, guard(request => { server[name] = [...server[name], ...request.body.items]; return { items: server[name] }; })],
    ])),
  };
  const requests = fakeApi(routes);
  useCartStore.getState().addItem('1', { variantId: '10' });
  useWishlistStore.getState().add('1');
  startAccountSync();
  assert.equal(requests.length, 0, 'a guest’s lists stay on the device');

  await useAuthStore.getState().signIn({});
  await tick(20);
  assert.deepEqual(useCartStore.getState().items.map(item => item.productId), ['2', '1'], 'both carts joined');
  assert.ok(!requests.some(item => item.method === 'PUT'), 'taking over the server’s list is not a change');

  useWishlistStore.getState().add('2');
  await flushAccountLists();
  assert.deepEqual(server.wishlist.map(item => item.productId), ['1', '2']);

  online = false;
  useCartStore.getState().removeItem(cart.cartKey('2', '20'));
  await flushAccountLists();
  assert.equal(JSON.parse(memory.get('zeedat.account-sync.v1')).cart, true, 'a change that wasn’t saved is remembered');
  await assert.rejects(useAuthStore.getState().signOut());
  assert.equal(useAuthStore.getState().status, 'signed-in', 'still signed in: the server did not end the session');
  assert.equal(useCartStore.getState().items.length, 1);

  online = true;
  await flushAccountLists();
  assert.deepEqual(server.cart.map(item => item.productId), ['1']);
  await useAuthStore.getState().signOut();
  assert.deepEqual([useCartStore.getState().items.length, useWishlistStore.getState().items.length], [0, 0], 'the copy leaves the device');
  assert.deepEqual(server.cart.map(item => item.productId), ['1'], 'the account keeps it');
  assert.doesNotMatch([...memory.values()].join(), /Test|firstName|price/i);
});
