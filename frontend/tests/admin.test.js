import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ADMIN_SECTIONS, PERMISSIONS, PROPOSED_ROLES, can, visibleSections } from '../src/config/admin.js';
import { SAMPLE_REORDER_LEVEL, collect, sampleOrdersFor, sampleRepairsFor } from '../src/mocks/adminData.js';
import { db, stockRows } from '../src/mocks/adminDb.js';
import { mockAdminBackend as backend } from '../src/mocks/mockAdminBackend.js';
import { sampleProducts } from '../src/mocks/products.js';
import { averageOf, buildTrend, lowStock, revenueOf, salesByCategory, topProducts } from '../src/utils/adminMetrics.js';
import { formatCompact, niceTicks, percentChange } from '../src/utils/chartScale.js';
import { buildBuckets, countDays, presetRange, readRange, validateRange, writeRange } from '../src/utils/dateRange.js';
import { adminHref } from '../src/utils/routes.js';
import { sortRows } from '../src/utils/tableSort.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const sourcesIn = folder => readdirSync(new URL(folder, import.meta.url), { recursive: true }).filter(name => /\.jsx?$/.test(name)).map(name => [name, read(`${folder}${name.replaceAll('\\', '/')}`)]);
const TODAY = '2026-12-10';
const NOW = new Date('2026-12-10T15:00:00+05:30');

test('presets include today and compare with the same number of days before', () => {
  assert.deepEqual(presetRange('today', TODAY), { preset: 'today', from: TODAY, to: TODAY, days: 1, previous: { from: '2026-12-09', to: '2026-12-09' } });
  const month = presetRange('30d', TODAY);
  assert.deepEqual([month.from, month.to, month.days, month.previous.from, month.previous.to], ['2026-11-11', TODAY, 30, '2026-10-12', '2026-11-10']);
  assert.equal(presetRange('12m', TODAY).from, '2026-01-01');
  assert.equal(presetRange('12m', '2026-03-31').from, '2025-04-01');
  assert.equal(presetRange('nonsense', TODAY).preset, '30d');
});

test('custom ranges are validated and survive a round trip through the URL', () => {
  assert.deepEqual(validateRange('2026-12-01', TODAY, TODAY), {});
  assert.ok(validateRange('', TODAY, TODAY).from);
  assert.ok(validateRange('2026-12-05', '2026-12-01', TODAY).from);
  assert.ok(validateRange('2026-12-01', '2026-12-11', TODAY).to, 'no future dates');
  assert.ok(validateRange('2025-01-01', TODAY, TODAY).from, 'no more than a year');
  const range = readRange(new URLSearchParams('from=2026-11-01&to=2026-11-07'), TODAY);
  assert.deepEqual([range.preset, range.days, range.previous.from], ['custom', 7, '2026-10-25']);
  assert.equal(writeRange(new URLSearchParams('compare=off&range=7d'), range).toString(), 'compare=off&from=2026-11-01&to=2026-11-07');
  assert.equal(writeRange(new URLSearchParams('from=2026-11-01&to=2026-11-07'), presetRange('30d', TODAY)).toString(), '');
  assert.equal(readRange(new URLSearchParams('from=2026-02-30&to=<script>'), TODAY).preset, '30d');
});

test('buckets cover every day once and the series add up to the totals', () => {
  for (const preset of ['today', '7d', '30d', '90d', '12m']) {
    const range = presetRange(preset, TODAY);
    const buckets = buildBuckets(range);
    if (preset === 'today') assert.equal(buckets.length, 24);
    else {
      assert.equal(buckets[0].from, range.from);
      assert.equal(buckets.at(-1).to, range.to);
      assert.equal(buckets.reduce((sum, item) => sum + countDays(item.from, item.to), 0), range.days);
      assert.equal(buckets[0].previousFrom, range.previous.from);
      assert.equal(buckets.at(-1).previousTo, range.previous.to);
    }
    const orders = collect(sampleOrdersFor, range.from, range.to, NOW);
    const before = collect(sampleOrdersFor, range.previous.from, range.previous.to, NOW);
    const trend = buildTrend(range, orders, before, revenueOf);
    assert.equal(trend.reduce((sum, point) => sum + point.current, 0), revenueOf(orders), preset);
    assert.equal(trend.reduce((sum, point) => sum + point.previous, 0), revenueOf(before), `${preset} before`);
  }
  assert.equal(buildTrend(presetRange('today', TODAY), [], [], revenueOf, 14).filter(point => point.current === null).length, 9, 'hours still to come are gaps, not zeros');
});

test('revenue leaves out cancelled orders and categories add up to it', () => {
  const line = (productId, category, quantity, unitPrice) => ({ productId, name: productId, category, quantity, unitPrice });
  const orders = [
    { status: 'delivered', total: 300, itemCount: 2, lines: [line('a', 'laptops', 1, 200), line('b', 'smartphones', 1, 100)] },
    { status: 'cancelled', total: 999, itemCount: 1, lines: [line('a', 'laptops', 1, 999)] },
    { status: 'placed', total: 100, itemCount: 1, lines: [line('b', 'smartphones', 1, 100)] },
  ];
  assert.equal(revenueOf(orders), 400);
  assert.equal(averageOf(orders), 200);
  assert.equal(averageOf([]), null, 'no orders is not an average of zero');
  assert.equal(salesByCategory(orders).reduce((sum, item) => sum + item.value, 0), 400);
  assert.deepEqual(topProducts(orders).map(item => [item.id, item.units]), [['b', 2], ['a', 1]]);
  const month = collect(sampleOrdersFor, '2026-11-11', TODAY, NOW);
  assert.equal(salesByCategory(month).reduce((sum, item) => sum + item.value, 0), revenueOf(month), 'every sample product has a category');
});

test('sample records are repeatable, clearly labelled and never in the future', () => {
  assert.deepEqual(sampleOrdersFor('2026-12-01', TODAY), sampleOrdersFor('2026-12-01', TODAY));
  const orders = collect(sampleOrdersFor, '2026-12-01', TODAY, NOW);
  assert.ok(orders.length > 20);
  assert.ok(orders.every(order => order.reference.startsWith('SAMPLE-') && order.customer.startsWith('Sample customer') && Date.parse(order.createdAt) <= NOW.getTime()));
  assert.equal(new Set(orders.map(order => order.reference)).size, orders.length);
  assert.ok(collect(sampleRepairsFor, '2026-11-01', TODAY, NOW).every(repair => /Sample|Custom/.test(repair.device)));
  const stock = stockRows();
  for (const product of sampleProducts) {
    for (const variant of product.variants) {
      const item = stock.find(row => row.id === variant.id);
      assert.equal(item.quantity === 0, variant.availability === 'out-of-stock', item.sku);
      assert.equal(item.quantity > 0 && item.quantity <= SAMPLE_REORDER_LEVEL, variant.availability === 'low-stock', item.sku);
    }
  }
  assert.equal(stock.length, [...db.products.values()].filter(product => product.status === 'published').flatMap(product => product.variants).length);
  assert.equal(lowStock(stock)[0].quantity, 0);
});

test('sections, permissions and links are declared once and agree', () => {
  assert.equal(new Set(ADMIN_SECTIONS.map(section => section.path)).size, ADMIN_SECTIONS.length);
  for (const role of PROPOSED_ROLES) assert.ok(role.permissions.every(item => PERMISSIONS.includes(item)), role.id);
  const technician = PROPOSED_ROLES.find(role => role.id === 'technician');
  assert.deepEqual(visibleSections(technician).flatMap(group => group.sections.map(section => section.id)), ['dashboard', 'inventory', 'repairs']);
  assert.equal(can(null, 'orders.view'), false);
  assert.equal(adminHref(), '#/admin');
  assert.equal(adminHref('orders'), '#/admin/orders');
});

test('the mock backend leaves out what a role may not see, like the API must', async () => {
  const range = presetRange('7d');
  await backend.previewRole('technician');
  const technician = await backend.getDashboard(range);
  assert.deepEqual([technician.sales, technician.orders, technician.products], [null, null, null]);
  assert.ok(technician.repairs && technician.inventory);
  assert.ok(technician.activity.every(item => item.kind === 'repair'));
  assert.ok((await backend.search('sample')).every(group => group.id === 'repairs'));
  await assert.rejects(backend.getRecord('order', 'SAMPLE-261201-01'), error => error.status === 403);
  await backend.previewRole('sales');
  const sales = await backend.getDashboard(range);
  assert.equal(sales.sales, null, 'order staff do not receive revenue');
  assert.ok(sales.products.top.every(item => item.revenue === null));
  await backend.previewRole('owner');
  const owner = await backend.getDashboard(range);
  assert.ok(owner.sales && owner.orders && owner.products && owner.repairs && owner.isSample);
  const [latest] = owner.orders.recent;
  assert.equal((await backend.getRecord('order', latest.reference)).total, latest.total);
  await assert.rejects(backend.getRecord('order', 'SAMPLE-nope'), error => error.status === 404);
});

test('today is compared with the same time of day, not a whole earlier day', async () => {
  const dashboard = await backend.getDashboard(presetRange('today'));
  const range = presetRange('today');
  const whole = collect(sampleOrdersFor, range.previous.from, range.previous.to);
  const cutOff = Date.now() - 86400000;
  assert.equal(dashboard.orders.total.previous, whole.filter(order => Date.parse(order.createdAt) <= cutOff).length);
});

test('axis ticks, compact numbers and changes', () => {
  assert.deepEqual(niceTicks(87), [0, 25, 50, 75, 100]);
  assert.deepEqual(niceTicks(3, 4, { integer: true }), [0, 1, 2, 3]);
  assert.ok(niceTicks(1234567).at(-1) >= 1234567);
  assert.deepEqual(niceTicks(0), [0, 1]);
  assert.deepEqual([950, 12400, 4250000].map(formatCompact), ['950', '12.4K', '4.25M']);
  assert.equal(percentChange(150, 100), 50);
  assert.equal(percentChange(5, 0), null, 'never an infinite increase');
});

test('table sorting keeps missing values last in both directions', () => {
  const columns = [{ key: 'n' }];
  const rows = [{ n: 2 }, { n: null }, { n: 10 }, { n: 1 }];
  assert.deepEqual(sortRows(rows, columns, { key: 'n', direction: 'asc' }).map(row => row.n), [1, 2, 10, null]);
  assert.deepEqual(sortRows(rows, columns, { key: 'n', direction: 'desc' }).map(row => row.n), [10, 2, 1, null]);
  assert.equal(sortRows(rows, columns, null), rows);
});

test('the admin is separate from the storefront and keeps no credentials or records in storage', () => {
  const app = read('../src/App.jsx');
  assert.match(app, /lazy\(\(\) => import\('\.\/admin\/AdminApp\.jsx'\)\)/, 'loaded only under /admin');
  const admin = [...sourcesIn('../src/admin/'), ['adminStore', read('../src/store/adminStore.js')], ['http', read('../src/services/adminBackend.http.js')]];
  for (const [name, source] of admin) {
    assert.doesNotMatch(source, /localStorage\.|sessionStorage|Authorization|from '[^']*mocks\//, name);
    assert.doesNotMatch(source, /role\.id === '|role === '/, `${name} must check permissions, not role names`);
  }
  assert.match(read('../src/store/adminStore.js'), /saveJSON\(KEY, \{ collapsed \}\)/);
  for (const folder of ['../src/components/', '../src/pages/', '../src/layouts/']) {
    for (const [name, source] of sourcesIn(folder)) assert.doesNotMatch(source, /#\/admin|adminHref|adminService/, `${name} must not link to the admin`);
  }
});
