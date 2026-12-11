/*
 * API checks (Module 16): the real PHP code on a throwaway MariaDB.
 *   node --test "backend/tests/*.test.mjs"
 */
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { resolveCatalogue } from '../../frontend/src/services/catalogueService.js';
import { Client } from './support/client.mjs';
import { ROOT, startDatabase, toolsAvailable } from './support/database.mjs';

const skip = toolsAvailable ? false : 'MariaDB tools not found. Set MYSQL_BIN.';
const PASSWORD = 'Preview2026';
let db; let api; let second;
const staff = {}; // signed-in clients by role
const guest = () => new Client(api.url);
const day = offset => new Date(Date.now() + 5.5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);

before(async () => {
  if (skip) return;
  db = await startDatabase();
  await db.console(['migrate']);
  await db.console(['seed']);
  for (const who of ['owner', 'technician1', 'sales', 'editor', 'customer']) await db.console(['password:set', `--email=${who}@example.com`], { input: `${PASSWORD}\n` });
  const settings = { MEDIA_PATH: path.join(db.storage, 'media') };
  [api, second] = await Promise.all([db.serve(settings), db.serve(settings)]);
  for (const [role, email] of Object.entries({ owner: 'owner', technician: 'technician1', sales: 'sales', editor: 'editor' })) {
    staff[role] = new Client(api.url, { area: 'staff' });
    assert.equal((await staff[role].signIn(`${email}@example.com`, PASSWORD)).status, 200, role);
  }
});
after(() => db?.stop());

const check = (name, run) => test(name, { skip }, run);
const clearLimits = () => db.sql('DELETE FROM rate_limits');
const stockOf = async id => Number((await db.sql(`SELECT COALESCE(SUM(quantity), 0) FROM inventory WHERE variant_id = ${id}`))[0][0]);
const setStock = async (id, quantity) => { await db.sql(`UPDATE inventory SET quantity = 0 WHERE variant_id = ${id}; UPDATE inventory SET quantity = ${quantity} WHERE variant_id = ${id} ORDER BY branch_id LIMIT 1`); };
const detail = { customer: { name: 'Test Shopper', email: 'shopper@example.com', phone: '0771234567' }, fulfilment: { method: 'delivery', address: { recipient: 'Test Shopper', line1: '1 Sample Road', city: 'Colombo', district: 'Colombo', postalCode: '' } }, paymentMethod: 'bank-transfer' };
const key = () => `test-${crypto.randomUUID()}`;
const order = (client, items, more = {}, idempotency = key()) => client.post('/checkout/orders', { ...detail, items, ...more }, { headers: { 'Idempotency-Key': idempotency } });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

/* ---------- Form of the API ---------- */

check('answers have one form and safe headers', async () => {
  const ok = await guest().get('/health');
  assert.deepEqual(ok.data, { status: 'ok', service: 'zeedat-api' });
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(ok.headers.get('x-powered-by'), null);
  const missing = await guest().get('/nope');
  assert.equal(missing.status, 404);
  assert.deepEqual(Object.keys(missing.error), ['code', 'message', 'fields']);
  const method = await guest().send('DELETE', '/health', { csrf: false });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET');
  const raw = body => fetch(`${api.url}/api/v1/cart/quote`, { method: 'POST', body, headers: { 'Content-Type': 'application/json' } });
  assert.equal((await raw('{broken')).status, 400);
  assert.equal((await fetch(`${api.url}/api/v1/cart/quote`, { method: 'POST', body: 'a=1', headers: { 'Content-Type': 'text/plain' } })).status, 415);
});

check('a failure says nothing about the server', async () => {
  const broken = await db.serve({ DB_PASSWORD: 'wrong' });
  const answer = await new Client(broken.url).get('/products');
  broken.stop();
  assert.equal(answer.status, 500);
  assert.doesNotMatch(JSON.stringify(answer.error), /SQL|PDO|password|\.php|zeedat_test/i);
  assert.match(answer.error.message, /Reference: [0-9a-f]{8}/);
});

check('only the database helper talks to PDO, and no SQL holds a request value', async () => {
  for (const folder of ['controllers', 'middleware', 'models', 'services', 'validation', 'utils']) {
    for (const name of (await readdir(path.join(ROOT, 'backend', folder))).filter(file => file.endsWith('.php'))) {
      const source = await readFile(path.join(ROOT, 'backend', folder, name), 'utf8');
      if (!['Db.php', 'MigrationService.php'].includes(name)) assert.doesNotMatch(source, /->(query|exec|prepare)\(|Db::pdo\(/, name);
      if (name !== 'Request.php') assert.doesNotMatch(source, /\$_(GET|POST|REQUEST|FILES)\b/, name);
      assert.doesNotMatch(source, /\b(eval|shell_exec|unserialize|md5|sha1|extract)\(/, name);
    }
  }
});

/* ---------- Access ---------- */

const routes = async () => [...(await readFile(path.join(ROOT, 'backend/routes/api.php'), 'utf8')).matchAll(/^\s+\['(\w+)', '([^']+)', [^,]+(?:, (.+?))?\],(?:\s*\/\/.*)?$/gm)].map(([, method, route, needs = '']) => ({ method, route, needs }));
const fill = route => route.replace('{key}', 'footer').replace(/\{\w+\}/g, '999999');

check('every admin route refuses visitors, customers and staff without the permission', async () => {
  const list = (await routes()).filter(item => item.route.startsWith('/admin'));
  assert.ok(list.length >= 69, `${list.length} admin routes`);
  const open = ['/admin/auth/csrf', '/admin/auth/sign-in'];
  const customer = guest();
  await customer.signIn('customer@example.com', PASSWORD);
  const permissions = Object.fromEntries((await staff.owner.get('/admin/staff')).data.roles.map(role => [role.id, role.permissions]));
  for (const { method, route, needs } of list) {
    if (open.includes(route)) continue;
    assert.match(needs, /'can'|\$staff/, `${method} ${route} names what it needs`);
    for (const client of [guest(), customer]) assert.equal((await client.send(method, fill(route), { csrf: false, body: method === 'GET' ? undefined : {} })).status, 401, `${method} ${route} without a staff session`);
    const allowed = [...(needs.match(/'can' => (.+)\]/)?.[1] || '').matchAll(/'([a-z]+\.[a-z]+)'/g)].map(([, name]) => name);
    if (!allowed.length) continue;
    for (const [role, client] of Object.entries(staff)) {
      if (role === 'owner' || allowed.some(name => permissions[role].includes(name))) continue;
      const answer = await client.send(method, fill(route), { body: method === 'GET' ? undefined : {} });
      assert.equal(answer.status, 403, `${method} ${route} as ${role}`);
    }
  }
});

check('a registered customer gets into the admin only after the owner role is given in the database', async () => {
  const details = { firstName: 'New', lastName: 'Owner', email: 'new.owner@example.com', phone: '0771234567', password: 'Testing12345' };
  const customer = guest();
  assert.ok((await customer.post('/auth/register', details)).status < 300);
  const admin = () => new Client(api.url, { area: 'staff' });
  assert.equal((await admin().signIn(details.email, details.password)).status, 401);
  // The exact line from the guide, so the guide can't go out of date.
  const line = (await readFile(path.join(ROOT, 'docs/deployment.md'), 'utf8')).match(/^INSERT IGNORE INTO user_roles.+$/m)[0].trim();
  await db.sql(line.replace('YOU@EXAMPLE.COM', details.email));
  const owner = admin();
  assert.equal((await owner.signIn(details.email, details.password)).status, 200);
  const session = (await owner.get('/admin/session')).data;
  assert.equal(session.role.id, 'owner');
  assert.ok(session.permissions.includes('staff.manage'));
  await db.sql(`DELETE FROM user_roles WHERE user_id = (SELECT id FROM users WHERE email = '${details.email}')`);
  await clearLimits();
});

check('every change needs the CSRF token of its own session', async () => {
  for (const { method, route, needs } of (await routes()).filter(item => item.method !== 'GET' && !item.needs.includes("'csrf' => false"))) {
    const client = route.startsWith('/admin') ? staff.owner : guest();
    if (needs.includes('$customer')) continue; // the same check, after 401
    assert.equal((await client.send(method, fill(route), { csrf: false, body: {} })).status, 419, `${method} ${route}`);
  }
  await clearLimits();
  const other = guest();
  await other.get('/auth/csrf');
  const thief = guest();
  thief.csrf = (await other.get('/auth/csrf')).data.csrfToken;
  assert.equal((await thief.post('/auth/sign-in', { email: 'customer@example.com', password: PASSWORD })).status, 419);
});

check('signing in starts a new session with a safe cookie', async () => {
  const client = guest();
  await client.get('/auth/csrf');
  const before = client.cookies.get('zeedat_session');
  const token = client.csrf = (await client.get('/auth/csrf')).data.csrfToken;
  const answer = await client.signIn('Customer@Example.com ', PASSWORD);
  assert.equal(answer.status, 200);
  assert.notEqual(client.cookies.get('zeedat_session'), before);
  assert.notEqual(client.csrf, token);
  const cookie = answer.setCookies.at(-1);
  assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Lax/i); assert.match(cookie, /path=\/api/i);
  assert.equal((await db.sql(`SELECT COUNT(*) FROM sessions WHERE id = '${client.cookies.get('zeedat_session')}'`))[0][0], '0', 'only a hash is stored');
  assert.equal(JSON.stringify(answer.data).includes('password_hash'), false);
  const old = guest(); old.cookies.set('zeedat_session', before);
  assert.equal((await old.get('/auth/session')).data.user, null);
  assert.equal((await client.get('/auth/session')).data.user.email, 'customer@example.com');
  const copied = new Client(client.base.replace('/api/v1', '')); copied.cookies = new Map(client.cookies);
  await client.post('/auth/sign-out');
  assert.equal((await copied.get('/auth/session')).data.user, null, 'signing out ends the session on the server');
  const secure = await db.serve({ APP_ENV: 'production' });
  const strict = await new Client(secure.url).get('/auth/csrf');
  secure.stop();
  assert.match(strict.setCookies[0], /secure/i);
});

check('wrong passwords give one message and are limited', async () => {
  const known = await guest().signIn('customer@example.com', 'WrongPassword1');
  const unknown = await guest().signIn('nobody@example.com', 'WrongPassword1');
  assert.equal(known.status, 401);
  assert.deepEqual(known.error, unknown.error);
  assert.equal((await new Client(api.url, { area: 'staff' }).signIn('customer@example.com', PASSWORD)).status, 401, 'a customer is not staff');
  const client = guest();
  let last;
  for (let attempt = 0; attempt < 8; attempt += 1) last = await client.signIn('lockout@example.com', 'WrongPassword1');
  assert.equal(last.status, 429);
  assert.ok(Number(last.headers.get('retry-after')) > 0);
  await clearLimits();
});

check('registration, password rules, reset link and password change', async () => {
  const client = guest();
  const form = { firstName: 'New', lastName: 'Person', email: 'new@example.com', phone: '', password: 'short' };
  assert.ok((await client.post('/auth/register', form)).error.fields.password);
  const made = await client.post('/auth/register', { ...form, password: 'GoodPassword9', role: 'owner', status: 'active' });
  assert.equal(made.status, 201);
  assert.equal(made.data.user.email, 'new@example.com');
  assert.match((await db.sql("SELECT password_hash FROM users WHERE email = 'new@example.com'"))[0][0], /^\$2y\$/);
  assert.equal((await db.sql("SELECT COUNT(*) FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE u.email = 'new@example.com'"))[0][0], '0');
  assert.equal((await guest().post('/auth/register', { ...form, password: 'GoodPassword9' })).status, 409);

  const known = await guest().post('/auth/password/forgot', { email: 'new@example.com' });
  const unknown = await guest().post('/auth/password/forgot', { email: 'nobody@example.com' });
  assert.deepEqual([known.status, known.data], [unknown.status, unknown.data]);
  const mails = (await readdir(db.storage, { recursive: true })).filter(name => /mail/.test(name));
  const texts = (await Promise.all(mails.map(name => readFile(path.join(db.storage, name), 'utf8').catch(() => '')))).join('\n');
  const token = /token=([a-f0-9]{64})/.exec(texts)[1];
  assert.equal((await db.sql(`SELECT COUNT(*) FROM password_resets WHERE token_hash = '${token}'`))[0][0], '0');
  assert.equal((await guest().post('/auth/password/check', { token })).data.valid, true);
  assert.equal((await guest().post('/auth/password/reset', { token, password: 'OtherPassword9' })).status, 200);
  assert.equal((await guest().post('/auth/password/reset', { token, password: 'OtherPassword9' })).status, 400, 'a link works once');
  assert.equal((await client.get('/auth/session')).data.user, null, 'a reset ends every session');

  const [here, there] = [guest(), guest()];
  for (const one of [here, there]) assert.equal((await one.signIn('new@example.com', 'OtherPassword9')).status, 200);
  assert.equal((await here.put('/account/password', { currentPassword: 'nope', newPassword: 'ThirdPassword9' })).status, 400);
  assert.equal((await here.put('/account/password', { currentPassword: 'OtherPassword9', newPassword: 'ThirdPassword9' })).status, 200);
  assert.ok((await here.get('/auth/session')).data.user);
  assert.equal((await there.get('/auth/session')).data.user, null);
});

/* ---------- Catalogue ---------- */

check('the catalogue answers like the sample catalogue it replaces', async () => {
  const requests = [[null, null, ''], ['smartphones', null, ''], ['smartphones', '5g-phones', 'sort=price-asc'], ['smartphones', null, 'brand=brand-a,brand-b&availability=in-stock&storage=256-gb'], ['mobile-accessories', null, 'sort=price-desc&page=2'],
    [null, null, 'min=50000&max=150000&sort=newest'], ['smartphones', null, 'storage=nonsense&brand=nope'], [null, null, 'page=999'], ['laptops', null, 'sort=newest&availability=low-stock,out-of-stock']];
  for (const [category, sub, query] of requests) {
    const expected = resolveCatalogue({ category, sub, query });
    const { status, data } = await guest().get(`/products?${new URLSearchParams({ ...(category && { category }), ...(sub && { sub }) })}&${query}`);
    const label = `${category} ${sub} ${query}`;
    if (category && !expected.categories.some(item => item.slug === category)) { assert.equal(status, 404, label); continue; }
    assert.deepEqual(data.items.map(item => item.id), expected.items.map(item => String(Number(item.id.slice(2)))), label);
    assert.deepEqual([data.total, data.scopeTotal, data.page, data.pageCount, data.start, data.end], [expected.total, expected.scopeTotal, expected.page, expected.pageCount, expected.start, expected.end], label);
    assert.deepEqual(data.categories, expected.categories, label);
    assert.deepEqual(data.subcategories, expected.subcategories, label);
    assert.deepEqual(data.state, expected.state, label);
    assert.deepEqual(data.facets.price, expected.facets.price, label);
    assert.deepEqual(data.facets.availability, expected.facets.availability, label);
  }
});

check('hidden products and odd input stay out of the store', async () => {
  const { product, related, accessories } = (await guest().get('/products/android-smartphone-6-7-inch-display')).data;
  assert.equal(product.id, '1');
  assert.ok(related.length && accessories.length);
  assert.ok(product.variants.every(variant => variant.stockQuantity <= 10), 'the exact stock level stays private');
  await db.sql("UPDATE products SET status = 'draft' WHERE id = 1");
  assert.equal((await guest().get('/products/android-smartphone-6-7-inch-display')).status, 404);
  assert.deepEqual((await guest().get('/products/lookup?ids=1')).data, []);
  await db.sql("UPDATE products SET status = 'published' WHERE id = 1");
  for (const odd of ["' OR 1=1 --", '%', '_', '<script>', '\u0000', '💡']) {
    const answer = await guest().get(`/products?q=${encodeURIComponent(odd)}&category=${encodeURIComponent('')}`);
    assert.equal(answer.status, 200, odd);
    assert.equal((await guest().get(`/search?q=${encodeURIComponent(odd)}`)).status, 200, odd);
  }
  assert.equal((await guest().get("/products?category=x' OR 1=1")).status, 404);
  assert.equal((await guest().get('/products?category[]=smartphones&page[]=2')).status, 200);
});

/* ---------- Prices and orders ---------- */

check('prices, discounts and totals come from the database', async () => {
  await setStock(1, 20);
  const items = [{ productId: '1', variantId: '1', quantity: 2, unitPrice: 1, price: 1 }];
  const quote = (await guest().post('/cart/quote', { items, coupon: 'demo10', total: 5 })).data;
  assert.deepEqual([quote.lines[0].unitPrice, quote.subtotal, quote.deliveryFee], [129990, 259980, null]);
  assert.equal(quote.total, quote.subtotal - quote.discount);
  assert.ok(quote.discount > 0);
  const placed = await order(guest(), items, { discountCode: 'DEMO10', total: 1, discount: 259979, expectedTotal: quote.total });
  assert.equal(placed.status, 201);
  assert.deepEqual([placed.data.totals.subtotal, placed.data.totals.discount, placed.data.totals.total], [quote.subtotal, quote.discount, quote.total]);
  assert.equal(await stockOf(1), 18);
  assert.equal((await order(guest(), items, { expectedTotal: 1 })).error.code, 'price-changed');
  for (const quantity of [0, -3, 1.5, '2', 1e9]) assert.equal((await order(guest(), [{ ...items[0], quantity }])).status, 422, `quantity ${quantity}`);
  assert.equal((await order(guest(), [{ productId: '2', variantId: '1', quantity: 1 }])).error.code, 'cart-changed', 'a variant of another product');
  assert.equal((await order(guest(), items, { discountCode: 'NOPE' })).status, 422);
  assert.equal((await order(guest(), items, { paymentMethod: 'card' })).status, 422, 'card payment is not offered');
  assert.equal((await order(guest(), [])).status, 422);
  const incomplete = await order(guest(), items, { customer: { name: '', email: 'x', phone: '1' }, fulfilment: { method: 'delivery', address: {} } });
  assert.ok(['name', 'email', 'phone', 'line1', 'district'].every(field => incomplete.error.fields[field]), JSON.stringify(incomplete.error.fields));
});

check('sending an order twice stores it once', async () => {
  await clearLimits();
  await setStock(1, 20);
  const id = key();
  const items = [{ productId: '1', variantId: '1', quantity: 1 }];
  const answers = await Promise.all([order(new Client(api.url), items, {}, id), order(new Client(second.url), items, {}, id), order(new Client(api.url), items, {}, id)]);
  assert.deepEqual(answers.map(answer => answer.status), [201, 201, 201], JSON.stringify(answers.map(answer => answer.error)));
  assert.equal(new Set(answers.map(answer => answer.data.reference)).size, 1);
  assert.equal(await stockOf(1), 19);
  assert.equal((await order(guest(), [{ ...items[0], quantity: 2 }], {}, id)).status, 409);
  assert.equal((await order(guest(), items, {}, 'short')).status, 400);
});

check('two servers never sell the same item twice', async () => {
  await clearLimits();
  await setStock(1, 3); await setStock(2, 3);
  const a = { productId: '1', variantId: '1', quantity: 1 }; const b = { productId: '1', variantId: '2', quantity: 1 };
  const answers = await Promise.all(Array.from({ length: 10 }, (_, index) => order(new Client(index % 2 ? api.url : second.url), index % 2 ? [a, b] : [b, a])));
  assert.equal(answers.filter(answer => answer.status === 201).length, 3, JSON.stringify(answers.map(answer => answer.status)));
  assert.ok(answers.filter(answer => answer.status !== 201).every(answer => answer.error.code === 'cart-changed'));
  assert.deepEqual([await stockOf(1), await stockOf(2)], [0, 0]);
});

check('a usage limit holds when several people order at once', async () => {
  await clearLimits();
  await setStock(1, 20);
  const coupon = await staff.owner.post('/admin/coupons', { code: 'once-only', type: 'fixed', value: 500, usageLimit: 1 });
  assert.equal(coupon.status, 201, JSON.stringify(coupon.error));
  const answers = await Promise.all(Array.from({ length: 6 }, (_, index) => order(new Client(index % 2 ? api.url : second.url), [{ productId: '1', variantId: '1', quantity: 1 }], { discountCode: 'ONCE-ONLY', customer: { ...detail.customer, email: `p${index}@example.com` } })));
  assert.equal(answers.filter(answer => answer.status === 201).length, 1, JSON.stringify(answers.map(answer => answer.error?.message)));
  assert.equal(await stockOf(1), 19);
  const used = (await staff.owner.get('/admin/coupons')).data.find(item => item.code === 'ONCE-ONLY');
  assert.deepEqual([used.used, used.state], [1, 'used-up']);
  assert.equal((await staff.owner.delete(`/admin/coupons/${used.id}`)).status, 409);
});

/* ---------- Ownership ---------- */

check('customers reach their own records only', async () => {
  await clearLimits(); await setStock(1, 20);
  const [one, two] = [guest(), guest()];
  await one.signIn('customer@example.com', PASSWORD);
  await two.post('/auth/register', { firstName: 'Second', lastName: 'Person', email: 'second@example.com', password: 'GoodPassword9' });
  const address = { label: 'Home', recipient: 'Second Person', line1: '2 Sample Road', city: 'Kandy', district: 'Kandy' };
  const saved = (await two.post('/account/addresses', address)).data;
  assert.equal(saved.address.isDefault, true);
  const { id } = saved.address;
  assert.equal((await one.put(`/account/addresses/${id}`, address)).status, 404);
  assert.equal((await one.delete(`/account/addresses/${id}`)).status, 404);
  assert.equal((await one.post(`/account/addresses/${id}/default`)).status, 404);
  const { reference } = (await order(two, [{ productId: '1', variantId: '1', quantity: 1 }])).data;
  assert.equal((await two.get(`/account/orders/${reference}`)).data.order.reference, reference);
  assert.equal((await one.get(`/account/orders/${reference}`)).status, 404);
  assert.equal((await one.get('/account/orders')).data.orders.some(item => item.reference === reference), false);
  assert.equal((await guest().get('/account/orders')).status, 401);
});

check('cart and wishlist follow the account and hold no prices', async () => {
  const client = guest();
  await client.signIn('second@example.com', 'GoodPassword9');
  await client.put('/account/cart', { items: [{ productId: '1', variantId: '1', quantity: 2, unitPrice: 5 }] });
  const merged = (await client.post('/account/cart/merge', { items: [{ productId: '1', variantId: '1', quantity: 1 }, { productId: '1', variantId: '2', quantity: 3 }, { productId: '9999', variantId: '99999', quantity: 1 }] })).data.items;
  assert.deepEqual(merged, [{ productId: '1', variantId: '1', quantity: 2 }, { productId: '1', variantId: '2', quantity: 3 }]);
  await client.put('/account/wishlist', { items: [{ productId: '5', variantId: null, addedAt: 1000 }] });
  const list = (await client.post('/account/wishlist/merge', { items: [{ productId: '7', variantId: null, addedAt: 2000 }] })).data.items;
  assert.deepEqual(list.map(item => item.productId).sort(), ['5', '7']);
});

/* ---------- Staff: orders and stock ---------- */

check('orders move forward, reject stale changes, and give stock back when cancelled', async () => {
  await clearLimits(); await setStock(1, 5);
  const { reference } = (await order(guest(), [{ productId: '1', variantId: '1', quantity: 2 }])).data;
  const url = `/admin/orders/${reference}`;
  const { version } = (await staff.sales.get(url)).data;
  assert.equal((await staff.sales.post(`${url}/advance`, {})).status, 409, 'a change without its version');
  const next = await staff.sales.post(`${url}/advance`, { version });
  assert.equal(next.data.status, 'confirmed');
  assert.equal((await staff.sales.post(`${url}/advance`, { version })).status, 409);
  assert.equal((await staff.sales.post(`${url}/payment`, { version: next.data.version, reference: '4111 1111 1111 1111' })).status, 422, 'card numbers are never stored');
  const paid = await staff.sales.post(`${url}/payment`, { version: next.data.version, reference: 'SLIP-100' });
  assert.equal(paid.data.paymentStatus, 'paid');
  assert.equal((await staff.sales.post(`${url}/refund`, { version: paid.data.version, amount: 100, reason: 'other', note: 'A test refund' })).status, 403);
  const tooMuch = await staff.owner.post(`${url}/refund`, { version: paid.data.version, amount: 99999999, reason: 'other', note: 'A test refund' });
  assert.ok(tooMuch.error.fields.amount);
  assert.equal(await stockOf(1), 3);
  const cancelled = await staff.sales.post(`${url}/cancel`, { version: paid.data.version, reason: 'other', note: 'A test order', restock: true });
  assert.equal(cancelled.data.status, 'cancelled', JSON.stringify(cancelled.error));
  assert.equal(await stockOf(1), 5);
  const history = (await staff.owner.get(`/admin/audit?type=order&id=${reference}`)).data;
  assert.deepEqual(history.map(item => item.action), ['order.cancel', 'order.payment', 'order.advance']);
  assert.ok(history.every(item => item.actor && item.role));
});

check('stock changes need a reason, never go below zero and leave a trail', async () => {
  await setStock(1, 5);
  const url = '/admin/stock/1/adjustments';
  assert.ok((await staff.owner.post(url, { mode: 'remove', quantity: 6, reason: 'damaged' })).error.fields.quantity);
  assert.ok((await staff.owner.post(url, { mode: 'add', quantity: 1 })).error.fields.reason);
  const { modes, value } = JSON.parse(await readFile(path.join(ROOT, 'backend/config/contracts.json'), 'utf8')).products.adjustmentReasons.find(item => item.modes.includes('add'));
  assert.ok(modes);
  const done = await staff.owner.post(url, { mode: 'add', quantity: 4, reason: value, note: 'A test delivery', by: 'Somebody else' });
  assert.equal(done.data.quantity, 9, JSON.stringify(done.error));
  const last = (await staff.owner.get('/admin/stock/movements')).data.items[0];
  assert.deepEqual([last.change, last.before, last.after], [4, 5, 9]);
  assert.notEqual(last.by, 'Somebody else');
});

/* ---------- Staff: products ---------- */

check('products: validation, versions, publishing, duplicates and CSV', async () => {
  const product = (await staff.owner.get('/admin/products/1/edit')).data;
  const renamed = await staff.owner.put('/admin/products/1', { ...product, name: 'Renamed phone' });
  assert.equal(renamed.status, 200, JSON.stringify(renamed.error));
  assert.equal(renamed.data.variants[0].id, product.variants[0].id, 'variants keep their ids');
  assert.deepEqual(renamed.data.variants.map(item => item.stock), product.variants.map(item => item.stock), 'the product form never changes stock');
  assert.equal((await staff.owner.put('/admin/products/1', product)).status, 409);
  const bad = await staff.owner.put('/admin/products/1', { ...renamed.data, variants: renamed.data.variants.map(item => ({ ...item, price: -5 })) });
  assert.equal(bad.status, 422);
  const copy = await staff.owner.post('/admin/products/1/duplicate');
  assert.equal(copy.status, 201, JSON.stringify(copy.error));
  assert.equal(copy.data.status, 'draft');
  assert.equal((await guest().get(`/products/${copy.data.slug}`)).status, 404);
  const draft = await staff.owner.post('/admin/products', { name: 'Only a name', category: 'smartphones', variants: [{ sku: '', price: '', reorderLevel: 5 }] });
  assert.equal(draft.status, 201, JSON.stringify(draft.error));
  assert.equal((await staff.owner.post(`/admin/products/${draft.data.id}/status`, { status: 'published', version: draft.data.version })).status, 422, 'an unfinished product can’t be published');

  const rows = (await staff.owner.get('/admin/products/export?q=Renamed')).data;
  assert.ok(rows.length >= 4);
  const csv = `sku,product_name,category,subcategory,brand,regular_price,promo_price,low_stock_level\n${rows[0].sku},Renamed phone,smartphones,android-phones,brand-a,125000,,5\nNEW-CSV-1,=cmd|calc,smartphones,android-phones,brand-a,1000,,5\nBAD-CSV,,nope,,,x,,`;
  const checked = (await staff.owner.post('/admin/products/import/check', { csv })).data;
  assert.deepEqual(checked.rows.map(row => row.action), ['update', 'create', 'skip'], JSON.stringify(checked));
  assert.deepEqual((await staff.owner.post('/admin/products/import', { csv })).data, { updated: 1, created: 1, skipped: 1 });
  assert.equal((await guest().get('/products/lookup?ids=1')).data[0].variants[0].price, 125000);
});

check('categories and brands that are in use can’t be deleted', async () => {
  assert.equal((await staff.owner.delete('/admin/categories/smartphones')).status, 422);
  assert.equal((await staff.owner.delete('/admin/brands/brand-a')).status, 422);
  const made = await staff.owner.post('/admin/brands', { name: 'Test Brand', visible: true });
  assert.equal(made.status, 201, JSON.stringify(made.error));
  assert.equal((await staff.owner.delete(`/admin/brands/${made.data.slug}`)).status, 200);
});

/* ---------- Uploads ---------- */

const upload = (client, bytes, name, type) => { const form = new FormData(); form.append('file', new Blob([bytes], { type }), name); form.append('alt', 'A test image'); return client.send('POST', '/admin/media', { body: form }); };

check('uploads accept images only, whatever the name says', async () => {
  const php = Buffer.from('<?php echo 1;');
  for (const [bytes, name, type] of [[php, 'a.php', 'image/png'], [php, 'a.png', 'image/png'], [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'), 'a.svg', 'image/svg+xml'], [PNG.subarray(0, 20), 'cut.png', 'image/png']]) {
    assert.equal((await upload(staff.editor, bytes, name, type)).status, 422, name);
  }
  const made = await upload(staff.editor, PNG, '../../evil.php', 'application/x-php');
  assert.equal(made.status, 201, JSON.stringify(made.error));
  assert.match(made.data.src, /^\/media\/[a-f0-9]{32}\.png$/);
  const file = await fetch(api.url + made.data.src);
  assert.deepEqual([file.status, file.headers.get('content-type')], [200, 'image/png']);
  assert.equal((await fetch(`${api.url}/media/..%2f..%2findex.php`)).headers.get('content-type').startsWith('application/json'), true);
  assert.equal((await staff.editor.delete(`/admin/media/${made.data.id}`)).status, 200);
  assert.notEqual((await fetch(api.url + made.data.src)).status, 200);
});

/* ---------- Website content ---------- */

check('content is cleaned, versioned, and public only after publishing', async () => {
  const url = '/admin/content/homepage';
  const page = (await staff.editor.get(url)).data;
  const content = structuredClone(page.draft);
  const hero = content.sections.find(section => section.type === 'hero');
  hero.props.title = 'A new title'; hero.props.accent = ''; hero.props.script = '<script>alert(1)</script>';
  content.sections.push({ id: 'evil', type: 'html', enabled: true, props: { html: '<b>' } });
  const saved = await staff.editor.put(url, { content, version: page.version });
  assert.equal(saved.status, 200, JSON.stringify(saved.error));
  assert.equal(saved.data.hasChanges, true);
  assert.doesNotMatch(JSON.stringify(saved.data.draft), /script|"html"/);
  const live = async () => (await guest().get('/site')).data.documents.homepage.sections.find(section => section.type === 'hero').props.title;
  assert.notEqual(await live(), 'A new title');
  assert.equal((await staff.editor.put(url, { content, version: page.version })).status, 409);
  const publisher = (await staff.editor.get('/admin/session')).data.permissions.includes('content.publish') ? staff.editor : staff.owner;
  assert.equal((await publisher.post(`${url}/publish`, { version: saved.data.version })).status, 200);
  assert.equal(await live(), 'A new title');

  const now = (await staff.editor.get(url)).data;
  const marked = structuredClone(now.draft);
  marked.sections.find(section => section.type === 'hero').props.title = '<img src=x onerror=alert(1)>';
  marked.sections.find(section => section.type === 'hero').props.primaryCta = { label: 'Go', link: { route: 'javascript:alert(1)' } };
  const bad = await staff.editor.put(url, { content: marked, version: now.version });
  const refused = await publisher.post(`${url}/publish`, { version: bad.data.version });
  assert.equal(refused.status, 422);
  assert.ok(Object.values(refused.error.fields).includes('Use plain text only. HTML is not allowed.'), JSON.stringify(refused.error.fields));
  assert.equal((await staff.editor.post(`${url}/discard`, { version: bad.data.version })).data.hasChanges, false);
});

check('every document can be published as it stands', async () => {
  for (const { key: name } of (await staff.owner.get('/admin/content')).data) {
    const document = (await staff.owner.get(`/admin/content/${name}`)).data;
    const saved = await staff.owner.put(`/admin/content/${name}`, { content: document.draft, version: document.version });
    assert.deepEqual(saved.data?.draft, document.draft, `${name} ${JSON.stringify(saved.error)}`);
    const done = await staff.owner.post(`/admin/content/${name}/publish`, { version: saved.data.version });
    assert.equal(done.status, 200, `${name} ${JSON.stringify(done.error)}`);
    assert.equal(done.data.hasChanges, false);
  }
});

check('campaigns run between their dates and never clash', async () => {
  const at = minutes => new Date(Date.now() + (330 + minutes) * 60000).toISOString().slice(0, 16);
  const form = { name: 'Test campaign', startsAt: at(-60), endsAt: at(60), hero: { enabled: false }, announcement: { enabled: true, message: 'A test announcement', link: null }, offers: [] };
  const made = await staff.owner.post('/admin/campaigns', form);
  assert.equal(made.status, 201, JSON.stringify(made.error));
  assert.deepEqual((await guest().get('/site')).data.campaigns, []);
  const live = await staff.owner.post(`/admin/campaigns/${made.data.id}/status`, { status: 'published', version: made.data.version });
  assert.equal(live.data?.state, 'running', JSON.stringify(live.error));
  const shown = (await guest().get('/site')).data.campaigns;
  assert.equal(shown.length, 1);
  assert.doesNotMatch(JSON.stringify(shown), /Test campaign/, 'the internal name stays with staff');
  const other = (await staff.owner.post('/admin/campaigns', { ...form, name: 'Second campaign' })).data;
  assert.ok((await staff.owner.post(`/admin/campaigns/${other.id}/status`, { status: 'published', version: other.version })).error.fields.startsAt);
  assert.equal((await staff.owner.delete(`/admin/campaigns/${made.data.id}`)).status, 409);
  const off = await staff.owner.post(`/admin/campaigns/${made.data.id}/status`, { status: 'draft', version: live.data.version });
  assert.equal(off.data.state, 'draft');
  assert.equal((await staff.owner.delete(`/admin/campaigns/${made.data.id}`)).status, 200);
});

/* ---------- Repairs ---------- */

check('a repair goes from request to collection', async () => {
  await clearLimits();
  const devices = (await guest().get('/care/devices')).data;
  const contracts = JSON.parse(await readFile(path.join(ROOT, 'backend/config/contracts.json'), 'utf8')).repairs;
  const service = contracts.serviceTypes.find(item => item.devices.includes('mobile-phone')).value;
  const values = { deviceType: 'mobile-phone', serviceType: service, brand: devices['mobile-phone'][0].value, model: devices['mobile-phone'][0].models[0], topic: contracts.topics[service]['mobile-phone'][0].value, description: 'The screen does not turn on after a fall.', date: day(3), alternativeDate: '', time: contracts.timePreferences[0], name: 'Repair Person', phone: '077 765 4321', email: 'repair@example.com' };
  const form = new FormData();
  form.append('data', JSON.stringify(values));
  form.append('attachments[]', new Blob([PNG], { type: 'image/png' }), 'photo.png');
  const made = await guest().send('POST', '/care/requests', { body: form });
  assert.equal(made.status, 201, JSON.stringify(made.error));
  const { reference } = made.data;
  assert.equal(made.data.attachmentCount, 1);

  const track = contact => guest().post('/care/track', { reference, contact });
  assert.equal((await track('+94 77 765 4321')).data.status, 'request-received');
  const [wrongContact, wrongReference] = [await track('0770000000'), await guest().post('/care/track', { reference: 'REPAIR-NOPE', contact: '0777654321' })];
  assert.deepEqual([wrongContact.status, wrongContact.error], [wrongReference.status, wrongReference.error]);

  const url = `/admin/repairs/${reference}`;
  let repair = (await staff.technician.get(url)).data;
  assert.equal((await staff.technician.send('GET', `${url}/attachments/${repair.attachments[0].id}`)).headers.get('content-type'), 'image/png');
  assert.equal((await staff.sales.get(`${url}/attachments/${repair.attachments[0].id}`)).status, 403);
  const act = async (action, body = {}) => { const answer = await staff.technician.post(`${url}/${action}`, { ...body, version: repair.version }); if (answer.data) repair = answer.data; return answer; };
  assert.equal((await act('advance')).status, 409, 'needs a technician');
  await act('assign', { technicianId: repair.technicians[0].id });
  await act('advance');
  await act('note', { text: 'The display connector is damaged.' });
  assert.equal((await act('quote', { items: [{ description: 'Screen', amount: -1 }], send: true })).status, 422);
  await act('quote', { items: [{ description: 'Sample part', amount: 1500.5 }, { description: 'Sample work', amount: 500 }], note: '', send: true });
  const seen = (await track('repair@example.com')).data;
  assert.equal(seen.quote.total, 2000.5);
  assert.doesNotMatch(JSON.stringify(seen), /connector is damaged/, 'staff notes stay with staff');
  await act('reply', { approved: true, channel: 'Phone call' });
  await act('advance');
  await act('advance', { summary: 'Replaced the display connector.' });
  assert.equal((await act('advance')).data.status, 'completed', JSON.stringify(repair));
  assert.equal((await act('advance')).status, 409);
});

/* ---------- Staff: customers, dashboard, accounts, settings ---------- */

check('suspending a customer ends their sessions', async () => {
  const client = guest();
  await client.signIn('second@example.com', 'GoodPassword9');
  const found = (await staff.owner.get('/admin/customers?q=second@example.com')).data.items[0];
  assert.ok((await staff.owner.post(`/admin/customers/${found.id}/status`, { status: 'suspended', reason: '', version: found.version })).error.fields.reason);
  assert.equal((await staff.owner.post(`/admin/customers/${found.id}/status`, { status: 'suspended', reason: 'A test reason', version: found.version })).status, 200);
  assert.equal((await client.get('/account/orders')).status, 401);
  assert.equal((await guest().signIn('second@example.com', 'GoodPassword9')).status, 401);
  const detailed = (await staff.owner.get(`/admin/customers/${found.id}`)).data;
  assert.equal(detailed.statusReason, 'A test reason');
  assert.equal(detailed.orderHistory.length, 1);
});

check('the dashboard adds up and hides what a role may not see', async () => {
  for (const query of ['', `?from=${day(0)}&to=${day(0)}`, `?from=${day(-200)}&to=${day(0)}`, `?from=${day(-10)}&to=${day(-3)}`]) {
    const { status, data, error } = await staff.owner.get(`/admin/dashboard${query}`);
    assert.equal(status, 200, JSON.stringify(error));
    const sum = list => Math.round(list.reduce((total, item) => total + (item.current ?? item.value ?? 0), 0) * 100) / 100;
    assert.equal(sum(data.orders.trend), data.orders.total.value, query);
    assert.equal(sum(data.orders.byStatus), data.orders.total.value, query);
    assert.equal(sum(data.sales.trend), data.sales.revenue.value, query);
    assert.equal(sum(data.sales.byCategory), data.sales.revenue.value, query);
  }
  assert.equal((await staff.owner.get(`/admin/dashboard?from=${day(-500)}&to=${day(0)}`)).status, 422);
  const technician = (await staff.technician.get('/admin/dashboard')).data;
  assert.deepEqual([technician.sales, technician.orders, technician.products], [null, null, null]);
  assert.ok(technician.repairs);
  assert.ok((await staff.technician.get('/admin/search?q=ZD')).data.every(group => group.id === 'repairs'));
  const list = (await staff.owner.get('/admin/notifications')).data;
  assert.ok(list.length);
  await staff.owner.post('/admin/notifications/read', { ids: [list[0].id] });
  assert.equal((await staff.owner.get('/admin/notifications')).data[0].read, true);
});

check('staff accounts: an owner always remains, and nobody promotes themselves', async () => {
  await clearLimits();
  const { staff: people } = (await staff.owner.get('/admin/staff')).data;
  const me = people.find(person => person.isYou);
  assert.equal((await staff.owner.put(`/admin/staff/${me.id}`, { ...me, role: 'sales' })).status, 409);
  assert.equal((await staff.owner.post(`/admin/staff/${me.id}/status`, { status: 'suspended', version: me.version })).status, 409);
  const added = await staff.owner.post('/admin/staff', { firstName: 'Extra', lastName: 'Person', email: 'extra@example.com', role: 'sales' });
  assert.equal(added.status, 201, JSON.stringify(added.error));
  const customerId = (await db.sql("SELECT id FROM users WHERE email = 'customer@example.com'"))[0][0];
  assert.equal((await staff.owner.put(`/admin/staff/${customerId}`, { firstName: 'Other', lastName: 'Person', email: 'other@example.com', role: 'owner', version: 1 })).status, 404, 'a customer can’t become staff here');
  const sales = people.find(person => person.email === 'sales@example.com');
  assert.equal((await staff.owner.post(`/admin/staff/${sales.id}/status`, { status: 'suspended', version: sales.version })).status, 200);
  assert.equal((await staff.sales.get('/admin/session')).status, 401, 'a suspension works at once');
});

check('closing the store stops orders', async () => {
  await setStock(1, 5);
  const now = (await staff.owner.get('/admin/settings/store')).data;
  assert.equal((await staff.owner.put('/admin/settings/store', { ...now, paymentMethods: ['card'] })).status, 422);
  assert.ok((await staff.owner.put('/admin/settings/store', { ...now, paymentMethods: [] })).error.fields.paymentMethods);
  const closed = await staff.owner.put('/admin/settings/store', { ...now, acceptingOrders: false });
  assert.equal(closed.data.acceptingOrders, false, JSON.stringify(closed.error));
  assert.equal((await order(guest(), [{ productId: '1', variantId: '1', quantity: 1 }])).error.code, 'orders-closed');
  assert.equal((await guest().get('/checkout/config')).data.acceptingOrders, false);
  assert.equal((await staff.owner.put('/admin/settings/store', { ...closed.data, acceptingOrders: true })).status, 200);
});

check('docs/api.md lists every route', async () => {
  const docs = await readFile(path.join(ROOT, 'docs/api.md'), 'utf8');
  for (const { method, route } of await routes()) assert.ok(docs.includes(`\`${method} ${route}\``), `${method} ${route}`);
});

check('nothing unexpected reached the error log', () => {
  for (const server of [api, second]) assert.doesNotMatch(server.log(), /ZEEDAT API error|PHP (Fatal|Warning|Deprecated)/, server.log().match(/.*(ZEEDAT API error|PHP ).*/g)?.join('\n'));
});
