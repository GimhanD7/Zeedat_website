/*
 * IN-MEMORY SAMPLE DATABASE for the admin (Modules 11-13). Everything is made
 * up and lasts until the page reloads; nothing here changes the storefront.
 *
 * Orders, repairs and customers are generated (mocks/adminData.js) and copied
 * into `db` the first time staff change them. Products start from the sample
 * catalogue. The mock backends are the only readers.
 *
 * `need`, `audit` and `checkVersion` stand where the PHP API must authorise
 * the request, write the audit log and reject stale edits. Here they are a
 * rehearsal running in the visitor's browser, not protection.
 */
import { ApiError } from '../services/apiClient.js';
import { can, PROPOSED_ROLES } from '../config/admin.js';
import { ORDER_STAGES } from '../config/account.js';
import { REPAIR_STAGES, topicsFor } from '../config/care.js';
import { navCategories } from '../config/navigation.js';
import { DISTRICTS } from '../config/sriLanka.js';
import { specFieldsFor, stockOf, variantName } from '../utils/adminProduct.js';
import { addDays, todayInSriLanka } from '../utils/dates.js';
import { collect, SAMPLE_REORDER_LEVEL, sampleOrdersFor, sampleRepairsFor, seeded } from './adminData.js';
import { SAMPLE_BRANDS, sampleProducts } from './products.js';

/* ---------- Session, permission, audit ---------- */

let roleId = 'owner';
export const setRole = id => { if (PROPOSED_ROLES.some(role => role.id === id)) roleId = id; };
export function session() {
  const role = PROPOSED_ROLES.find(item => item.id === roleId);
  return { user: { id: 'staff-sample-1', name: 'Sample Admin', email: 'admin@example.com' }, role: { id: role.id, label: role.label }, permissions: [...role.permissions], isSample: true };
}
export function need(permission) {
  if (!can(session(), permission)) throw new ApiError(403, 'forbidden', 'Your role does not have access to this.');
}

export const pause = (signal, delay = 220) => new Promise((resolve, reject) => {
  const abort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
  const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve(); }, delay);
  if (signal?.aborted) abort(); else signal?.addEventListener('abort', abort, { once: true });
});

export const invalid = (fields, message = 'Check the highlighted fields.') => new ApiError(422, 'invalid', message, fields);
export const notFound = what => new ApiError(404, 'not-found', `We couldn’t find that ${what}.`);
export function checkVersion(record, version) {
  if (version !== undefined && version !== record.version) throw new ApiError(409, 'conflict', 'This record changed after you opened it. Reload the page to see the latest version.');
}

/* ---------- Catalogue ---------- */

const TEMPLATE_DETAILS = (category, subcategory) => Object.fromEntries(specFieldsFor(category, subcategory).flatMap(group => group.fields)
  .filter(field => field.required && field.store === 'details').map(field => [field.key, `Sample ${field.label.toLowerCase()}`]));

function splitStock(quantity) {
  const first = Math.ceil(quantity * 0.7);
  return { 'branch-1': first, 'branch-2': quantity - first };
}
function sampleQuantity(variant, random) {
  if (variant.availability === 'out-of-stock') return 0;
  return variant.availability === 'low-stock' ? 1 + Math.floor(random() * SAMPLE_REORDER_LEVEL) : SAMPLE_REORDER_LEVEL + 3 + Math.floor(random() * 25);
}

/** Storefront sample record -> admin record (see utils/adminProduct.js for the shape). */
function toAdminProduct(item) {
  const random = seeded(`stock-${item.id}`);
  const label = (axis, value) => axis.options.find(option => option.value === value)?.label || value;
  return {
    id: item.id, version: 1, status: 'published', name: item.name, slug: item.slug, category: item.category, subcategory: item.subcategory, brand: item.brand,
    description: item.description, specs: { ...item.specs }, details: TEMPLATE_DETAILS(item.category, item.subcategory), promoFrom: '', promoTo: '',
    warranty: { type: 'unset', months: '', provider: '', notes: '' },
    axes: item.variantAxes.map(axis => ({ key: axis.key, options: axis.options.map(option => option.label) })),
    variants: item.variants.map(variant => ({
      id: variant.id, sku: variant.sku, options: Object.fromEntries(item.variantAxes.map(axis => [axis.key, label(axis, variant.options[axis.key])])),
      price: variant.compareAt ?? variant.price, promoPrice: variant.compareAt ? variant.price : null, reorderLevel: SAMPLE_REORDER_LEVEL,
      stock: splitStock(sampleQuantity(variant, random)), active: true,
    })),
    images: item.gallery.filter(image => image.src).map(image => ({ id: image.id, src: image.src, alt: image.alt })),
    updatedAt: `${item.releasedAt}T09:00:00+05:30`,
  };
}

/** Admin-only samples so every status is represented. They are not in the storefront's sample catalogue. */
const extra = (sourceId, id, changes) => {
  const product = toAdminProduct(sampleProducts.find(item => item.id === sourceId));
  return { ...product, id, slug: id, ...changes, variants: [{ ...product.variants[0], id: `${id}-v1`, options: {}, sku: changes.sku, stock: { 'branch-1': 0, 'branch-2': 0 }, price: changes.price }], axes: [], images: [] };
};

const products = new Map([
  ...sampleProducts.map(toAdminProduct),
  extra('s-001', 'sample-draft-phone', { name: 'Draft sample: 5G smartphone', status: 'draft', sku: 'SAMPLE-DRAFT-1', price: null, details: {}, specs: { network: '5g' }, updatedAt: '2026-12-08T10:00:00+05:30' }),
  extra('s-020', 'sample-draft-mouse', { name: 'Draft sample: travel mouse', status: 'draft', sku: 'SAMPLE-DRAFT-2', price: 5990, updatedAt: '2026-12-07T10:00:00+05:30' }),
  extra('s-015', 'sample-archived-power-bank', { name: 'Archived sample: power bank, 10,000 mAh', status: 'archived', sku: 'SAMPLE-ARCH-1', price: 6990, updatedAt: '2026-09-01T10:00:00+05:30' }),
].map(product => [product.id, product]));

export const db = {
  products,
  categories: navCategories.map(category => ({
    slug: category.slug, label: category.label, template: category.slug, visible: true,
    subcategories: category.groups.flatMap(group => group.links.map(link => ({ slug: link.slug, label: link.label, visible: true }))),
  })),
  brands: SAMPLE_BRANDS.map(brand => ({ ...brand, visible: true })),
  branches: [{ id: 'branch-1', label: 'Sample branch 1' }, { id: 'branch-2', label: 'Sample branch 2' }],
  settings: { branchInventory: false },
  movements: [],
  orders: new Map(),
  repairs: new Map(),
  customers: new Map(),
  audit: [],
  revision: 0,
};

let sequence = 0;
export const nextId = prefix => `${prefix}-${Date.now().toString(36)}-${(sequence += 1)}`;

/** Records who did what to which record. The server takes the actor from the session, never from the request. */
export function audit(action, type, id, summary, reason = null) {
  const { user, role } = session();
  db.revision += 1;
  db.audit.unshift({ id: nextId('audit'), at: new Date().toISOString(), actor: user.name, role: role.label, action, target: { type, id }, summary, reason: reason || null });
}

/** One row per SKU on sale. */
export function stockRows({ all = false } = {}) {
  const rows = [];
  for (const product of db.products.values()) {
    if (!all && product.status !== 'published') continue;
    for (const variant of product.variants) {
      if (!all && !variant.active) continue;
      rows.push({
        id: variant.id, productId: product.id, name: product.name, option: variantName(variant.options), sku: variant.sku, category: product.category, status: product.status,
        price: variant.price, currency: 'LKR', quantity: stockOf(variant), stock: { ...variant.stock }, reorderLevel: variant.reorderLevel,
      });
    }
  }
  return rows;
}

/* ---------- Orders ---------- */

const at = (time, now) => new Date(Math.min(time, now.getTime())).toISOString();
const pad = value => String(value).padStart(3, '0');
export const customerIdOf = name => `c-${name.slice(-3)}`;

function stageHistory(stages, status, createdAt, now, hours) {
  const start = Date.parse(createdAt);
  const reached = status === 'cancelled' ? 1 : stages.findIndex(stage => stage.id === status) + 1;
  const history = stages.slice(0, reached).map((stage, index) => ({ status: stage.id, at: at(start + index * hours * 3600000, now), by: index ? 'Sample staff' : 'Customer', note: null }));
  if (status === 'cancelled') history.push({ status, at: at(start + hours * 3600000, now), by: 'Sample staff', note: 'Sample cancellation' });
  return history;
}

const PAYMENT_METHODS = { delivery: ['card', 'card', 'bank-transfer', 'cash-on-delivery'], pickup: ['card', 'bank-transfer', 'pay-at-store', 'pay-at-store'] };

function detailOrder(order, now) {
  const random = seeded(`details-${order.reference}`);
  const paymentMethod = PAYMENT_METHODS[order.fulfilment][Math.floor(random() * 4)];
  const onHandover = ['cash-on-delivery', 'pay-at-store'].includes(paymentMethod);
  const finished = ['delivered', 'collected'].includes(order.status);
  let paymentStatus = 'paid';
  if (order.status === 'cancelled') paymentStatus = paymentMethod === 'card' ? 'paid' : 'not-charged';
  else if (onHandover) paymentStatus = finished ? 'paid' : 'due';
  else if (paymentMethod === 'bank-transfer' && order.status === 'placed') paymentStatus = 'awaiting';
  return {
    ...order, version: 1, customerId: customerIdOf(order.customer), paymentMethod, paymentStatus, refund: null,
    address: order.fulfilment === 'delivery' ? { line1: `${1 + Math.floor(random() * 90)} Sample Road`, line2: '', city: 'Sample Town', district: DISTRICTS[Math.floor(random() * DISTRICTS.length)], postalCode: '10100' } : null,
    history: stageHistory(ORDER_STAGES[order.fulfilment], order.status, order.createdAt, now, 14),
  };
}

export const ordersBetween = (from, to, now = new Date()) => collect(sampleOrdersFor, from, to, now).map(order => db.orders.get(order.reference) || detailOrder(order, now));
export const recentOrders = (days, now = new Date()) => ordersBetween(addDays(todayInSriLanka(now), -days), todayInSriLanka(now), now);

/** Sample references carry their date: SAMPLE-261210-03. */
function byReference(reference, load) {
  const match = /^[A-Z]+-([0-9]{2})([0-9]{2})([0-9]{2})-[0-9]+$/.exec(reference || '');
  if (!match) return null;
  const date = `20${match[1]}-${match[2]}-${match[3]}`;
  return load(date, date).find(item => item.reference === reference) || null;
}
export const findOrder = reference => byReference(reference, ordersBetween);

/* ---------- Repairs ---------- */

export const technicians = [
  { id: 'tech-1', name: 'Sample technician 1' },
  { id: 'tech-2', name: 'Sample technician 2' },
  { id: 'tech-3', name: 'Sample technician 3' },
];
const DEVICE_KEYS = { 'Mobile phone': 'mobile-phone', Laptop: 'laptop', 'Desktop computer': 'desktop' };

function detailRepair(repair, now) {
  const random = seeded(`details-${repair.reference}`);
  const stage = REPAIR_STAGES.findIndex(item => item.id === repair.status);
  const topics = topicsFor('repair', DEVICE_KEYS[repair.deviceType]);
  const topic = topics[Math.floor(random() * topics.length)].label;
  const technician = technicians[Math.floor(random() * technicians.length)];
  const history = stageHistory(REPAIR_STAGES, repair.status, repair.createdAt, now, 20);
  const when = index => history[Math.min(index, history.length - 1)].at;
  // Amounts are sample figures to exercise the form, not ZEEDAT repair prices.
  const quote = stage >= 3 ? { status: 'sent', items: [{ description: 'Sample part', amount: 4000 + Math.floor(random() * 12) * 500 }, { description: 'Sample labour', amount: 2500 }], note: '', sentAt: when(3) } : null;
  return {
    ...repair, version: 1, customerId: customerIdOf(repair.customer), topic, issue: `Sample description: ${topic.toLowerCase()}.`, serial: null,
    technicianId: stage >= 1 ? technician.id : null,
    notes: stage >= 2 ? [{ id: 'note-1', at: when(1), by: technician.name, text: 'Sample inspection note: fault confirmed on the bench.' }] : [],
    quote, approval: stage >= 4 ? 'approved' : quote ? 'waiting' : 'none',
    completion: stage >= 5 ? { summary: 'Sample summary: faulty part replaced and device tested.', at: when(5), by: technician.name } : null,
    history,
  };
}

export const repairsBetween = (from, to, now = new Date()) => collect(sampleRepairsFor, from, to, now).map(repair => db.repairs.get(repair.reference) || detailRepair(repair, now));
export const recentRepairs = (days, now = new Date()) => repairsBetween(addDays(todayInSriLanka(now), -days), todayInSriLanka(now), now);
export const findRepair = reference => byReference(reference, repairsBetween);

/* ---------- Customers ---------- */

export const HISTORY_DAYS = 365;
const CUSTOMER_COUNT = 240;

function sampleCustomer(number) {
  const id = `c-${pad(number)}`;
  if (db.customers.has(id)) return db.customers.get(id);
  const random = seeded(`customer-${id}`);
  return {
    id, version: 1, name: `Sample customer ${pad(number)}`, email: `sample${pad(number)}@example.com`, phone: `+94 00 000 0${pad(number)}`, status: 'active', statusReason: null,
    district: DISTRICTS[Math.floor(random() * DISTRICTS.length)], joinedAt: `2025-${String(1 + Math.floor(random() * 11)).padStart(2, '0')}-${String(1 + Math.floor(random() * 27)).padStart(2, '0')}T10:00:00+05:30`,
  };
}

let cached = { key: null, rows: [] };
/** Every customer with order and repair totals for the last HISTORY_DAYS days. */
export function customerRows(now = new Date()) {
  const key = `${todayInSriLanka(now)}-${db.revision}`;
  if (cached.key === key) return cached.rows;
  const totals = new Map();
  const entry = id => totals.get(id) || totals.set(id, { orders: 0, spent: 0, repairs: 0, lastOrderAt: null }).get(id);
  for (const order of recentOrders(HISTORY_DAYS, now)) {
    const total = entry(order.customerId);
    total.orders += 1;
    if (order.status !== 'cancelled') total.spent += order.total;
    total.lastOrderAt = order.createdAt;
  }
  for (const repair of recentRepairs(HISTORY_DAYS, now)) entry(repair.customerId).repairs += 1;
  cached = { key, rows: Array.from({ length: CUSTOMER_COUNT }, (_, index) => { const customer = sampleCustomer(index + 1); return { ...customer, ...entry(customer.id) }; }) };
  return cached.rows;
}
export const findCustomer = id => { const match = /^c-([0-9]{3})$/.exec(id || ''); const number = Number(match?.[1]); return number >= 1 && number <= CUSTOMER_COUNT ? sampleCustomer(number) : null; };
