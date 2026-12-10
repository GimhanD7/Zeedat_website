import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canCancelOrder, nextOrderStatus, nextRepairStep } from '../src/config/adminOperations.js';
import { PROPOSED_ROLES } from '../src/config/admin.js';
import { CSV_COLUMNS, REQUIRED_SPECS } from '../src/config/adminProducts.js';
import { SPEC_TEMPLATES } from '../src/config/productDetail.js';
import { navCategories } from '../src/config/navigation.js';
import { httpAdminBackend } from '../src/services/adminBackend.http.js';
import { db, recentOrders, recentRepairs, stockRows } from '../src/mocks/adminDb.js';
import { mockAdminBackend as backend } from '../src/mocks/mockAdminBackend.js';
import { duplicateProduct, emptyProduct, parseAmount, promoState, specFieldsFor, stockOf, suggestSku, syncVariants, validateProduct } from '../src/utils/adminProduct.js';
import { checkImport, parseCsv, toCsv } from '../src/utils/csv.js';

const fails = (status, field) => error => error.status === status && (!field || field in error.fields);
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

/* ---------- Product form rules ---------- */

test('each category has its own specification fields, and required ones exist in its template', () => {
  const keys = (template, sub) => specFieldsFor(template, sub).flatMap(group => group.fields).filter(field => field.required).map(field => field.key);
  for (const key of ['ram', 'storage', 'displayType', 'processor', 'battery']) assert.ok(keys('smartphones', 'android-phones').includes(key), `smartphones ${key}`);
  for (const template of ['laptops', 'desktop-computers']) {
    for (const key of ['processor', 'ram', 'graphics', 'storage', 'os']) assert.ok(keys(template, 'gaming-desktops').includes(key), `${template} ${key}`);
  }
  assert.ok(!keys('desktop-computers', 'monitors').includes('processor'), 'a monitor has no processor');
  assert.deepEqual(keys('gaming-accessories', 'controllers'), ['platform']);
  for (const [template, rules] of Object.entries(REQUIRED_SPECS)) {
    const known = SPEC_TEMPLATES[template].flatMap(group => group.rows.map(row => row.key));
    const subs = navCategories.find(item => item.slug === template).groups.flatMap(group => group.links.map(link => link.slug));
    for (const rule of rules) {
      assert.ok(known.includes(rule.key), `${template}.${rule.key}`);
      for (const sub of [...(rule.only || []), ...(rule.except || [])]) assert.ok(subs.includes(sub), `${template} has no ${sub}`);
    }
  }
});

test('every published sample product passes the publish rules; a draft needs only a name and category', () => {
  for (const product of db.products.values()) {
    if (product.status === 'published') assert.deepEqual(validateProduct(product, { publish: true }), {}, product.name);
  }
  assert.deepEqual(Object.keys(validateProduct(emptyProduct())), ['name', 'category']);
  const draft = { ...emptyProduct(), name: 'Test phone', category: 'smartphones' };
  assert.deepEqual(validateProduct(draft), {});
  const missing = validateProduct(draft, { publish: true });
  for (const field of ['subcategory', 'brand', 'description', 'spec-ram', 'variant-0-sku', 'variant-0-price']) assert.ok(field in missing, field);
});

test('prices: promotional below regular, dates in order, nothing invented from bad input', () => {
  assert.deepEqual([parseAmount('12,990'), parseAmount(''), parseAmount('0')], [12990, null, 0]);
  assert.ok(Number.isNaN(parseAmount('-5')) && Number.isNaN(parseAmount('abc')) && Number.isNaN(parseAmount('1e5')));
  const product = { ...emptyProduct(), name: 'Test phone', category: 'smartphones', promoFrom: '2026-12-10', promoTo: '2026-12-01' };
  product.variants[0] = { ...product.variants[0], price: '1000', promoPrice: '1000' };
  const errors = validateProduct(product);
  assert.ok(errors['variant-0-promo'] && errors.promoTo);
  product.variants[0].promoPrice = '900';
  product.promoTo = '2026-12-20';
  assert.deepEqual(['2026-12-09', '2026-12-10', '2026-12-20', '2026-12-21'].map(day => promoState(product, day)), ['scheduled', 'running', 'running', 'ended']);
});

test('editing options keeps what was entered for variants that still exist', () => {
  const base = { ...emptyProduct(), category: 'smartphones', name: 'Test phone', axes: [{ key: 'colour', options: ['Black', 'Silver'] }], variants: [{ id: 'v1', sku: 'KEEP-1', options: {}, price: 500, promoPrice: null, reorderLevel: 3, stock: { 'branch-1': 4 }, active: true }] };
  const two = syncVariants(base);
  assert.deepEqual(two.map(item => [item.id, item.options.colour, item.price]), [['v1', 'Black', 500], [null, 'Silver', 500]]);
  assert.equal(stockOf(two[1]), 0, 'a new variant starts without stock');
  const four = syncVariants({ ...base, variants: two, axes: [...base.axes, { key: 'storage', options: ['128 GB', '256 GB'] }] });
  assert.equal(four.length, 4);
  assert.deepEqual(four.filter(item => item.id === 'v1').map(item => item.sku), ['KEEP-1'], 'the saved variant is used once');
  assert.match(suggestSku({ category: 'smartphones', brand: 'brand-a', name: 'Test phone' }, { colour: 'Black' }), /^[A-Z0-9][A-Z0-9-]{2,39}$/);
  const copy = duplicateProduct({ ...base, status: 'published' });
  assert.deepEqual([copy.status, copy.variants[0].sku, stockOf(copy.variants[0])], ['draft', '', 0]);
});

test('CSV survives a round trip, guards spreadsheet formulas and reports bad rows', () => {
  const name = 'Cable, 2 m "braided"\nnew line';
  const csv = toCsv(['a', 'b'], [{ a: name, b: '=HYPERLINK("x")' }]);
  const [, row] = parseCsv(csv);
  assert.equal(row[0], name);
  assert.equal(row[1], '\'=HYPERLINK("x")', 'exported formulas are neutralised');
  const lookup = { skus: new Set(['OLD-1']), categories: [{ slug: 'laptops', subcategories: [{ slug: 'business-laptops' }] }], brands: [{ slug: 'brand-a' }] };
  const file = rows => toCsv(CSV_COLUMNS, rows);
  const { rows } = checkImport(file([
    { sku: 'OLD-1', product_name: 'Existing', regular_price: 100 },
    { sku: 'NEW-1', product_name: 'New laptop', regular_price: '1,500', category: 'laptops' },
    { sku: 'NEW-1', product_name: 'Repeated', regular_price: 5, category: 'laptops' },
    { sku: 'NEW-2', product_name: 'No category', regular_price: 'free' },
  ]), lookup);
  assert.deepEqual(rows.map(item => item.action), ['update', 'create', 'skip', 'skip']);
  assert.equal(rows[1].values.price, 1500);
  assert.equal(rows[3].problems.length, 2);
  assert.match(checkImport('name\nx', lookup).error, /Missing: sku/);
  assert.match(checkImport('sku,"broken\n', lookup).error, /never closed/);
});

/* ---------- Mock backend: products and stock ---------- */

test('products: create a draft, refuse an incomplete publish, a taken SKU and a stale edit', async () => {
  await backend.previewRole('owner');
  const form = { ...emptyProduct(), name: 'Test travel mouse', category: 'computer-accessories' };
  const saved = await backend.saveProduct(form);
  assert.deepEqual([saved.status, stockOf(saved.variants[0])], ['draft', 0]);
  await assert.rejects(backend.saveProduct(saved, { publish: true }), fails(422, 'brand'));
  const taken = stockRows()[0].sku;
  await assert.rejects(backend.saveProduct({ ...saved, variants: [{ ...saved.variants[0], sku: taken }] }), fails(422, 'variant-0-sku'));
  const next = await backend.saveProduct({ ...saved, name: 'Test unicorn mouse', variants: [{ ...saved.variants[0], stock: { 'branch-1': 999 } }] });
  assert.equal(stockOf(next.variants[0]), 0, 'stock in the form is ignored');
  await assert.rejects(backend.saveProduct(saved), fails(409));
  const archived = await backend.setProductStatus(next.id, 'archived', { version: next.version });
  assert.equal((await backend.listProducts({ q: 'unicorn' })).total, 0, 'archived products leave the default list');
  assert.equal((await backend.listProducts({ q: 'unicorn', status: 'archived' })).total, 1);
  assert.equal(archived.status, 'archived');
  const trail = await backend.listAudit({ type: 'product', id: next.id });
  assert.deepEqual(trail.map(entry => entry.action), ['product.archived', 'product.update', 'product.create']);
  assert.ok(trail.every(entry => entry.actor && entry.role && entry.at));
});

test('stock: adjustments need a reason, never go below zero and leave a record', async () => {
  const [row] = stockRows().filter(item => item.quantity > 5);
  await assert.rejects(backend.adjustStock(row.id, { mode: 'remove', quantity: row.quantity + 1, reason: 'damaged' }), fails(422, 'quantity'));
  await assert.rejects(backend.adjustStock(row.id, { mode: 'add', quantity: 2, reason: '' }), fails(422, 'reason'));
  await assert.rejects(backend.adjustStock(row.id, { mode: 'set', quantity: 1, reason: 'correction', note: '' }), fails(422, 'note'));
  assert.equal((await backend.adjustStock(row.id, { mode: 'remove', quantity: 2, reason: 'damaged' })).quantity, row.quantity - 2);
  assert.equal((await backend.adjustStock(row.id, { mode: 'set', quantity: 3, reason: 'count' })).quantity, 3);
  const { items } = await backend.listMovements({});
  assert.deepEqual([items[0].after, items[1].change], [3, -2]);
  assert.equal((await backend.listStock({ q: row.sku, state: 'low' })).total, 1, 'now shown as low');
  await backend.setBranchInventory(true);
  const before = stockRows().find(item => item.id === row.id);
  const branch = Object.keys(before.stock).find(id => before.stock[id] > 0);
  const other = Object.keys(before.stock).find(id => id !== branch);
  await backend.adjustStock(row.id, { mode: 'transfer', quantity: 1, branchId: branch, toBranchId: other, reason: 'transfer' });
  const after = stockRows().find(item => item.id === row.id);
  assert.deepEqual([after.quantity, after.stock[other]], [3, before.stock[other] + 1]);
  await backend.setBranchInventory(false);
});

test('categories and brands: names are unique, and ones in use cannot be deleted', async () => {
  await assert.rejects(backend.saveTaxonomy('brand', null, { name: 'Brand A' }), fails(422, 'name'));
  const brand = await backend.saveTaxonomy('brand', null, { name: 'Test brand', visible: true });
  await backend.deleteTaxonomy('brand', brand.slug);
  await assert.rejects(backend.deleteTaxonomy('brand', 'brand-a'), fails(422));
  const { categories } = await backend.getCatalogueOptions();
  const used = categories.find(item => item.productCount);
  await assert.rejects(backend.saveTaxonomy('category', used.slug, { ...used, subcategories: [] }), fails(422, 'subcategories'));
});

test('import updates prices and creates drafts, never published products or stock', async () => {
  const [row] = stockRows();
  const csv = toCsv(CSV_COLUMNS, [{ sku: row.sku, product_name: row.name, regular_price: 4321, stock: 777 }, { sku: 'TEST-IMPORT-1', product_name: 'Imported item', category: 'laptops', regular_price: 10, status: 'published' }]);
  assert.deepEqual(await backend.applyProductImport(csv), { updated: 1, created: 1, skipped: 0 });
  const after = stockRows({ all: true });
  assert.deepEqual([after.find(item => item.id === row.id).price, after.find(item => item.id === row.id).quantity], [4321, row.quantity]);
  assert.deepEqual([after.find(item => item.sku === 'TEST-IMPORT-1').status, after.find(item => item.sku === 'TEST-IMPORT-1').quantity], ['draft', 0]);
});

/* ---------- Mock backend: orders, customers, repairs ---------- */

test('orders move one step at a time; cancellation and refunds follow the rules', async () => {
  const order = recentOrders(60).find(item => item.status === 'placed' || item.status === 'confirmed');
  const next = nextOrderStatus(order);
  const moved = await backend.orderAction(order.reference, 'advance', { version: order.version });
  assert.equal(moved.status, next.id);
  assert.equal(moved.history.at(-1).status, next.id);
  await assert.rejects(backend.orderAction(order.reference, 'advance', { version: order.version }), fails(409), 'a second click on a stale page changes nothing');
  await assert.rejects(backend.orderAction(order.reference, 'cancel', { version: moved.version }), fails(422, 'reason'));
  const before = stockRows({ all: true }).find(row => row.productId === moved.lines[0].productId).quantity;
  const cancelled = await backend.orderAction(order.reference, 'cancel', { version: moved.version, reason: 'duplicate', restock: true });
  assert.equal(cancelled.status, 'cancelled');
  assert.ok(stockRows({ all: true }).find(row => row.productId === moved.lines[0].productId).quantity > before, 'items return to stock');
  assert.equal(canCancelOrder({ status: 'dispatched' }), false);

  const paid = recentOrders(60).find(item => item.paymentStatus === 'paid' && item.status !== 'cancelled');
  await assert.rejects(backend.orderAction(paid.reference, 'refund', { version: paid.version, amount: paid.total + 1, reason: 'returned' }), fails(422, 'amount'));
  const asked = await backend.orderAction(paid.reference, 'refund', { version: paid.version, amount: String(paid.total), reason: 'returned' });
  assert.equal(asked.paymentStatus, 'refund-requested');
  await assert.rejects(backend.orderAction(paid.reference, 'refund', { version: asked.version, amount: 1, reason: 'returned' }), fails(409), 'one request at a time');
  const due = recentOrders(60).find(item => item.paymentStatus === 'due');
  assert.equal((await backend.orderAction(due.reference, 'payment', { version: due.version, reference: 'TEST-1' })).paymentStatus, 'paid');
});

test('a repair goes from request to completed only with a technician, note, quotation, approval and work summary', async () => {
  const start = recentRepairs(90).find(item => item.status === 'request-received');
  const act = (repair, action, body) => backend.repairAction(start.reference, action, { version: repair.version, ...body });
  assert.ok(nextRepairStep(start).blocked);
  await assert.rejects(act(start, 'advance', {}), fails(409));
  await assert.rejects(act(start, 'quote', { items: [{ description: 'Part', amount: 1 }] }), fails(409), 'no quotation before inspection');
  let repair = await act(start, 'assign', { technicianId: 'tech-1' });
  repair = await act(repair, 'advance', {});
  assert.equal(repair.status, 'device-inspection');
  await assert.rejects(act(repair, 'quote', { items: [{ description: 'Test part', amount: '100' }], send: true }), fails(422), 'no quotation without a note');
  repair = await act(repair, 'note', { text: 'Test note about the fault' });
  await assert.rejects(act(repair, 'quote', { items: [{ description: '', amount: 'x' }], send: true }), fails(422, 'quote-0-amount'));
  repair = await act(repair, 'quote', { items: [{ description: 'Test part', amount: '1,500' }], send: true });
  assert.deepEqual([repair.status, repair.approval, repair.quote.items[0].amount], ['customer-approval', 'waiting', 1500]);
  await assert.rejects(act(repair, 'advance', {}), fails(409), 'no repair without approval');
  repair = await act(repair, 'reply', { approved: true, channel: 'Phone' });
  repair = await act(repair, 'advance', {});
  assert.equal(repair.status, 'repair-in-progress');
  await assert.rejects(act(repair, 'advance', {}), fails(422, 'summary'));
  repair = await act(repair, 'advance', { summary: 'Replaced the test part.' });
  repair = await act(repair, 'advance', {});
  assert.deepEqual([repair.status, repair.completion.summary, nextRepairStep(repair)], ['completed', 'Replaced the test part.', null]);
  await assert.rejects(act(repair, 'cancel', { reason: 'Too late now' }), fails(409));
  assert.equal(nextRepairStep({ status: 'customer-approval', approval: 'declined' }).stage, 'ready-for-collection', 'a declined device goes back unrepaired');
});

test('customers: search, history and a reason for every status change', async () => {
  const { items } = await backend.listCustomers({ sort: 'orders:desc' });
  const customer = await backend.getCustomer(items[0].id);
  assert.equal(customer.orderHistory.length, customer.orders);
  assert.equal((await backend.listCustomers({ q: customer.email })).total, 1);
  await assert.rejects(backend.setCustomerStatus(customer.id, 'suspended', { reason: '', version: customer.version }), fails(422, 'reason'));
  await backend.setCustomerStatus(customer.id, 'suspended', { reason: 'Test suspension', version: customer.version });
  assert.equal((await backend.listCustomers({ status: 'suspended' })).total, 1);
  assert.equal((await backend.listAudit({ type: 'customer', id: customer.id }))[0].reason, 'Test suspension');
});

/* ---------- Permissions ---------- */

test('every change is refused for a role without its permission, as the API must', async () => {
  const calls = {
    'products.manage': [() => backend.saveProduct(emptyProduct()), () => backend.setProductStatus('s-001', 'archived'), () => backend.duplicateProduct('s-001'), () => backend.saveTaxonomy('brand', null, {}), () => backend.deleteTaxonomy('brand', 'x'), () => backend.moveCategory('laptops', 1), () => backend.checkProductImport(''), () => backend.applyProductImport('')],
    'inventory.adjust': [() => backend.adjustStock('x', {}), () => backend.setBranchInventory(true)],
    'orders.manage': ['advance', 'payment', 'cancel'].map(action => () => backend.orderAction(recentOrders(5)[0].reference, action, {})),
    'orders.refund': ['refund', 'withdraw-refund'].map(action => () => backend.orderAction(recentOrders(5)[0].reference, action, {})),
    'customers.manage': [() => backend.setCustomerStatus('c-001', 'suspended', {})],
    'repairs.manage': [() => backend.repairAction(recentRepairs(60)[0].reference, 'note', {})],
    'customers.view': [() => backend.listCustomers({}), () => backend.getCustomer('c-001')],
    'audit.view': [() => backend.listAudit({ type: 'order', id: 'x' })],
  };
  for (const role of ['sales', 'technician']) {
    await backend.previewRole(role);
    const { permissions } = PROPOSED_ROLES.find(item => item.id === role);
    for (const [permission, list] of Object.entries(calls)) {
      if (permissions.includes(permission)) continue;
      for (const call of list) await assert.rejects(call(), fails(403), `${role} ${permission}`);
    }
  }
  await backend.previewRole('sales');
  assert.equal((await backend.getCustomer('c-001')).repairHistory, null, 'sales staff do not receive repairs');
  await backend.previewRole('owner');
});

test('the PHP adapter offers everything the mock does, and changes carry no actor', () => {
  const mock = Object.keys(backend).filter(name => name !== 'previewRole').sort();
  assert.deepEqual(Object.keys(httpAdminBackend).filter(name => !['signIn', 'signOut', 'changePassword'].includes(name)).sort(), mock, 'only the API has staff sessions');
  const source = read('../src/services/adminBackend.http.js');
  assert.doesNotMatch(source, /actor:|role:|localStorage/);
  assert.match(read('../src/admin/pages/orders/OrderPrint.jsx'), /not a tax invoice/);
});
