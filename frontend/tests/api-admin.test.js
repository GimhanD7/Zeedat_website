/* The admin against the PHP API (VITE_DATA_SOURCE=api), with a stand-in server. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeApi } from './support/fakeApi.js';

process.env.VITE_DATA_SOURCE = 'api';
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const admin = await import('../src/services/adminService.js');
const { useAdminStore } = await import('../src/store/adminStore.js');
const { orderTotals } = await import('../src/admin/format.js');

const csrf = { 'GET /admin/auth/csrf': { csrfToken: 't' } };
const owner = { user: { id: '1', name: 'Test Owner', email: 'owner@example.com' }, role: { id: 'owner', label: 'Owner' }, permissions: ['orders.view'], isSample: false };
const ended = { status: 401, error: { code: 'unauthenticated', message: 'Your session has ended.' } };
const wrong = { status: 401, error: { code: 'invalid-credentials', message: 'Wrong.' } };

test('staff sign in and out with the server session; nobody signed in is not an error page', async () => {
  let session = ended;
  const requests = fakeApi({
    ...csrf, 'GET /admin/session': () => session, 'GET /admin/notifications': [], 'POST /admin/auth/sign-out': { ok: true },
    'POST /admin/auth/sign-in': request => { if (request.body.password !== 'right') return wrong; session = owner; return owner; },
  });
  const store = useAdminStore;
  await store.getState().init();
  assert.equal(store.getState().status, 'signed-out');
  await assert.rejects(store.getState().signIn({ email: 'owner@example.com', password: 'nope' }), error => error.status === 401);
  assert.equal(store.getState().session, null);
  await store.getState().signIn({ email: 'owner@example.com', password: 'right' });
  assert.deepEqual([store.getState().status, store.getState().session.user.id], ['ready', '1']);
  assert.ok(requests.filter(item => item.method === 'POST').every(item => item.headers['X-CSRF-Token'] === 't'));
  await store.getState().signOut();
  assert.deepEqual([store.getState().status, store.getState().session], ['signed-out', null]);
});

test('a session that ends keeps the page, and signing in again carries on', async () => {
  fakeApi({ ...csrf, 'GET /admin/orders': ended, 'POST /admin/auth/sign-in': owner, 'GET /admin/notifications': [] });
  useAdminStore.setState({ status: 'ready', session: owner, record: { type: 'order', id: 'A' } });
  await assert.rejects(admin.listOrders({}));
  assert.deepEqual([useAdminStore.getState().status, useAdminStore.getState().expired], ['ready', true]);
  await useAdminStore.getState().signIn({});
  assert.deepEqual([useAdminStore.getState().expired, useAdminStore.getState().record?.id], [false, 'A']);
  await assert.rejects(admin.listOrders({}));
  fakeApi({ ...csrf, 'POST /admin/auth/sign-in': { ...owner, user: { ...owner.user, id: '2' } }, 'GET /admin/notifications': [] });
  await useAdminStore.getState().signIn({});
  assert.equal(useAdminStore.getState().record, null, 'another person does not see what was open');
});

test('new product images are uploaded once, then saved by id', async () => {
  let attempts = 0;
  const requests = fakeApi({
    ...csrf, 'POST /admin/media': { id: '9', src: '/media/a.png' },
    'PUT /admin/products/1': () => { attempts += 1; return attempts === 1 ? { status: 422, error: { code: 'invalid', message: 'Check', fields: { name: 'x' } } } : { id: '1' }; },
  });
  const product = { id: '1', version: 3, images: [{ id: '4', alt: 'Old', src: '/x.png' }, { id: 'new-a', alt: 'New', src: 'blob:x', file: new File(['a'], 'a.png', { type: 'image/png' }) }] };
  await assert.rejects(admin.saveProduct(product), error => error.fields.name === 'x');
  await admin.saveProduct(product);
  assert.equal(requests.filter(item => item.path === '/admin/media').length, 1);
  assert.deepEqual(requests.at(-1).body.images, [{ id: '4', alt: 'Old' }, { id: '9', alt: 'New' }]);
  assert.equal(requests.at(-1).body.version, 3);
});

test('records know their type and order amounts come from the server', async () => {
  fakeApi({ 'GET /admin/orders/Z': { reference: 'Z' } });
  assert.equal((await admin.getAdminRecord('order', 'Z')).type, 'order');
  const order = { fulfilment: 'delivery', total: 900, totals: { subtotal: 1000, discount: 100, discountLabel: 'TEN', deliveryFee: null } };
  assert.deepEqual(orderTotals(order).map(item => item.label), ['Items', 'Discount (TEN)', 'Delivery', 'Total, before delivery']);
  assert.equal(orderTotals({ ...order, totals: { ...order.totals, deliveryFee: 50 } }).at(-1).label, 'Total');
  assert.equal(admin.previewRole, undefined);
});
