import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ACCOUNT_SECTIONS, MAX_ADDRESSES, MAX_SIGN_IN_ATTEMPTS, ORDER_STAGES, REPAIR_STAGES } from '../src/config/account.js';
import { PREVIEW_ACCOUNT, SAMPLE_ORDERS } from '../src/mocks/accountData.js';
import { mockAccountBackend as backend, resetMockAccountBackend } from '../src/mocks/mockAccountBackend.js';
import { ApiError } from '../src/services/apiClient.js';
import { httpAccountBackend } from '../src/services/accountBackend.http.js';
import { getOrder, isMockAccountBackend, listOrders, listRepairs, recordCheckoutOrder, toOrderView } from '../src/services/accountService.js';
import { useAuthStore } from '../src/store/authStore.js';
import { buildTimeline, timelineProgress } from '../src/utils/timeline.js';
import { rules, validate } from '../src/utils/validation.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import { orderHref, readRoute, safeNextPath, signInHref } from '../src/utils/routes.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const { email, password } = PREVIEW_ACCOUNT;
const rejectsWith = (promise, code) => assert.rejects(promise, error => error instanceof ApiError && error.code === code);

/* ---------- Validation and redirects ---------- */

test('validation: meaningful messages for names, passwords and confirmations', () => {
  const schema = { first: [rules.name('your first name')], password: [rules.newPassword()], confirm: [rules.matches('password', 'The passwords don’t match.')], terms: [rules.checked('Accept the terms.')] };
  const errors = validate(schema, { first: 'A', password: 'short', confirm: 'other', terms: false });
  assert.match(errors.first, /at least 2 characters/);
  assert.match(errors.password, /at least 10 characters/);
  assert.equal(errors.confirm, 'The passwords don’t match.');
  assert.equal(errors.terms, 'Accept the terms.');
  assert.match(validate(schema, { password: 'onlyletterspassword' }).password, /letters and numbers/);
  assert.deepEqual(validate(schema, { first: 'Ann', password: 'Abcdefghij1', confirm: 'Abcdefghij1', terms: true }), {});
});

test('sign-in redirects only to internal paths', () => {
  assert.equal(safeNextPath('/account/orders'), '/account/orders');
  assert.equal(safeNextPath('/checkout'), '/checkout');
  for (const unsafe of ['//evil.example', 'https://evil.example', 'javascript:alert(1)', `/${String.fromCharCode(92)}evil.example`, '/account/sign-in', '', null]) {
    assert.equal(safeNextPath(unsafe), '/account', String(unsafe));
  }
  assert.equal(signInHref('/checkout'), '#/account/sign-in?next=%2Fcheckout');
});

test('account routes and page titles', () => {
  assert.deepEqual(readRoute(orderHref('SAMPLE-1')), { type: 'account', section: 'orders', reference: 'SAMPLE-1' });
  assert.deepEqual(readRoute('#/account/profile'), { type: 'account', section: 'profile' });
  assert.deepEqual(readRoute('#/account/profile/extra'), { type: 'not-found' });
  for (const section of ACCOUNT_SECTIONS.filter(item => item.path)) assert.ok(describeRoute({ type: 'account', section: section.path }), section.path);
  const app = read('../src/App.jsx');
  for (const path of ['/account/sign-in', '/account/register', '/account/forgot-password', '/account/reset-password', '/account/orders/:reference', '/account/addresses', '/account/profile', '/account/security', '/account/repairs', '/account/wishlist']) {
    assert.ok(app.includes(`"${path}"`), path);
  }
  assert.match(app, /<RequireAuth><OrdersPage \/><\/RequireAuth>/);
});

/* ---------- Timelines ---------- */

test('timelines: done, current and upcoming stages; finished and cancelled records', () => {
  const steps = buildTimeline(ORDER_STAGES.delivery, SAMPLE_ORDERS[0].history);
  assert.deepEqual(steps.map(step => step.state), ['done', 'done', 'done', 'current', 'upcoming']);
  assert.equal(steps[3].note, 'Courier and tracking details to be confirmed.');
  assert.equal(timelineProgress(steps), 4 / 5);
  const finished = buildTimeline(ORDER_STAGES.pickup, SAMPLE_ORDERS[1].history);
  assert.ok(finished.every(step => step.state === 'done'), 'the last stage of a finished order is done, not current');
  const cancelled = buildTimeline(ORDER_STAGES.delivery, SAMPLE_ORDERS[2].history);
  assert.deepEqual(cancelled.map(step => step.state), ['done', 'cancelled']);
  assert.equal(timelineProgress(cancelled), 0);
  assert.equal(buildTimeline(REPAIR_STAGES, []).every(step => step.state === 'upcoming'), true);
});

/* ---------- Mock backend (same interface as the PHP adapter) ---------- */

test('mock backend implements every method of the PHP session adapter', () => {
  for (const method of Object.keys(httpAccountBackend)) assert.equal(typeof backend[method], 'function', method);
  assert.equal(isMockAccountBackend, true, 'unit tests use the sample data');
});

test('sign in: generic failure message, lockout after repeated failures, session in memory', async () => {
  resetMockAccountBackend();
  assert.deepEqual(await backend.getSession(), { user: null });
  const unknown = await backend.signIn({ email: 'nobody@example.com', password: 'x' }).catch(error => error);
  const wrong = await backend.signIn({ email, password: 'wrong' }).catch(error => error);
  assert.equal(unknown.message, wrong.message, 'the same message whether or not the account exists');
  assert.equal(wrong.status, 401);
  const { user } = await backend.signIn({ email: ` ${email.toUpperCase()} `, password });
  assert.equal(user.email, email);
  assert.equal('password' in user, false, 'profiles never include the password');
  assert.equal((await backend.getSession()).user.id, user.id);
  await backend.signOut();
  assert.equal((await backend.getSession()).user, null);

  for (let attempt = 0; attempt < MAX_SIGN_IN_ATTEMPTS; attempt += 1) await backend.signIn({ email, password: 'wrong' }).catch(() => {});
  await rejectsWith(backend.signIn({ email, password }), 'too-many-attempts');
  resetMockAccountBackend();
});

test('register, profile and password changes', async () => {
  resetMockAccountBackend();
  await assert.rejects(backend.register({ firstName: 'A', lastName: 'B', email, password: 'Abcdefghij1' }), error => Boolean(error.fields.email));
  const { user } = await backend.register({ firstName: ' New ', lastName: 'Shopper', email: 'New@Example.com', phone: '077 123 4567', password: 'Abcdefghij1' });
  assert.equal(user.firstName, 'New');
  assert.equal(user.email, 'new@example.com');
  assert.equal(user.phone, '+94771234567');
  await rejectsWith(backend.updateProfile({ email: 'other@example.com' }), 'wrong-password');
  assert.equal((await backend.updateProfile({ email: 'other@example.com', currentPassword: 'Abcdefghij1' })).user.email, 'other@example.com');
  await rejectsWith(backend.updateProfile({ email }), 'email-taken');
  await rejectsWith(backend.changePassword({ currentPassword: 'nope', newPassword: 'Zyxwvutsrq9' }), 'wrong-password');
  await rejectsWith(backend.changePassword({ currentPassword: 'Abcdefghij1', newPassword: 'Abcdefghij1' }), 'same-password');
  await backend.changePassword({ currentPassword: 'Abcdefghij1', newPassword: 'Zyxwvutsrq9' });
  await backend.signOut();
  await rejectsWith(backend.signIn({ email: 'other@example.com', password: 'Abcdefghij1' }), 'invalid-credentials');
  assert.ok((await backend.signIn({ email: 'other@example.com', password: 'Zyxwvutsrq9' })).user);
  await backend.signOut();
  await rejectsWith(backend.listOrders(), 'unauthenticated');
  resetMockAccountBackend();
});

test('password reset: same answer for unknown emails, single-use links, sessions end', async () => {
  resetMockAccountBackend();
  assert.deepEqual(await backend.requestPasswordReset({ email: 'nobody@example.com' }), { ok: true, previewToken: null });
  const { previewToken } = await backend.requestPasswordReset({ email });
  assert.ok(previewToken);
  assert.deepEqual(await backend.checkResetToken(previewToken), { valid: true });
  await backend.signIn({ email, password });
  await backend.resetPassword({ token: previewToken, password: 'ResetPassword2028' });
  assert.equal((await backend.getSession()).user, null, 'resetting signs out');
  assert.deepEqual(await backend.checkResetToken(previewToken), { valid: false });
  await rejectsWith(backend.resetPassword({ token: previewToken, password: 'Another2029x' }), 'invalid-token');
  assert.ok((await backend.signIn({ email, password: 'ResetPassword2028' })).user);
  resetMockAccountBackend();
});

test('addresses: first is default, default moves on delete, limit enforced', async () => {
  resetMockAccountBackend();
  await backend.register({ firstName: 'Ann', lastName: 'Lee', email: 'ann@example.com', password: 'Abcdefghij1' });
  const address = { recipient: 'Ann Lee', line1: '1 Road', city: 'Town', district: 'Galle', postalCode: '80000' };
  const first = await backend.saveAddress({ ...address, label: 'Home' });
  assert.equal(first.address.isDefault, true, 'the first address becomes the default');
  const second = await backend.saveAddress({ ...address, label: 'Work', phone: '0112345678' });
  assert.equal(second.address.phone, '+94112345678');
  assert.equal(second.addresses.filter(item => item.isDefault).length, 1);
  const edited = await backend.saveAddress({ ...second.address, city: 'New Town' });
  assert.equal(edited.addresses.length, 2);
  assert.equal(edited.address.city, 'New Town');
  await backend.setDefaultAddress(second.address.id);
  const { addresses } = await backend.deleteAddress(second.address.id);
  assert.equal(addresses.length, 1);
  assert.equal(addresses[0].isDefault, true, 'deleting the default promotes another');
  for (let index = 1; index < MAX_ADDRESSES; index += 1) await backend.saveAddress({ ...address, label: `A${index}` });
  await rejectsWith(backend.saveAddress(address), 'too-many-addresses');
  resetMockAccountBackend();
});

/* ---------- Account service and auth store ---------- */

test('orders: display shape with provisional totals, labels and tracking; 404 for other orders', async () => {
  resetMockAccountBackend();
  await backend.signIn({ email, password });
  const orders = await listOrders();
  assert.equal(orders.length, 3);
  assert.ok(orders[0].createdAt >= orders[1].createdAt, 'newest first');
  const [latest] = orders;
  assert.equal(latest.statusLabel, 'Dispatched');
  assert.equal(latest.fulfilmentLabel, 'Home delivery');
  assert.equal(latest.totals.deliveryFee, null);
  assert.equal(latest.totals.total, latest.lines.reduce((sum, line) => sum + line.total, 0));
  assert.equal(latest.itemCount, 3);
  const detail = await getOrder(latest.reference);
  assert.equal(detail.address.district, 'Colombo');
  await rejectsWith(getOrder('SAMPLE-NOTMINE'), 'not-found');
  const repairs = await listRepairs();
  assert.equal(repairs[0].statusLabel, 'Customer Approval');
  assert.equal(repairs[0].quote, null, 'repair quotes stay to be confirmed');
  assert.equal(toOrderView({ ...SAMPLE_ORDERS[0], lines: [{ productId: 'gone', quantity: 1 }] }).lines[0].name, 'Product no longer listed');
  resetMockAccountBackend();
});

test('orders placed at checkout while signed in join the account history (mock)', async () => {
  resetMockAccountBackend();
  await backend.signIn({ email, password });
  const { user } = await backend.getSession();
  const order = {
    reference: 'SAMPLE-NEW00001', createdAt: new Date().toISOString(),
    request: { customer: { customerId: user.id }, fulfilment: { method: 'pickup', address: null }, paymentMethod: 'pay-at-store' },
    quote: { discount: 0, discountLabel: null, lines: [{ productId: 's-012', variant: { id: null }, quantity: 1, unitPrice: 1990 }] },
  };
  recordCheckoutOrder(order);
  recordCheckoutOrder(order);
  const orders = await listOrders();
  assert.equal(orders.filter(item => item.reference === 'SAMPLE-NEW00001').length, 1);
  assert.equal(orders[0].reference, 'SAMPLE-NEW00001');
  assert.equal(orders[0].statusLabel, 'Placed');
  recordCheckoutOrder({ ...order, reference: 'SAMPLE-GUEST001', request: { ...order.request, customer: { customerId: null } } });
  assert.ok(!(await listOrders()).some(item => item.reference === 'SAMPLE-GUEST001'), 'guest orders are not attached');
  resetMockAccountBackend();
});

test('auth store: session check, sign in, sign out; profile kept in memory only', async () => {
  resetMockAccountBackend();
  useAuthStore.setState({ status: 'unknown', user: null });
  await useAuthStore.getState().init();
  assert.equal(useAuthStore.getState().status, 'signed-out');
  await useAuthStore.getState().signIn({ email, password });
  assert.equal(useAuthStore.getState().status, 'signed-in');
  assert.equal(useAuthStore.getState().user.firstName, 'Sample');
  useAuthStore.getState().expire();
  assert.equal(useAuthStore.getState().user, null);
  await useAuthStore.getState().signIn({ email, password });
  await useAuthStore.getState().signOut();
  assert.equal(useAuthStore.getState().status, 'signed-out');
  const sources = ['../src/store/authStore.js', '../src/mocks/mockAccountBackend.js', '../src/services/apiClient.js'].map(read).join('\n');
  assert.doesNotMatch(sources, /localStorage\.setItem|saveJSON\([^)]*password|saveJSON\([^)]*token/i, 'no credentials in web storage');
  assert.match(read('../src/mocks/mockAccountBackend.js'), /saveJSON\(SESSION_KEY, userId \? \{ userId \} : null, 'session'\)/);
  resetMockAccountBackend();
});

