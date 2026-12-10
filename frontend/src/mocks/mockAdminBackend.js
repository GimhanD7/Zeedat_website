/*
 * MOCK admin backend (Module 11): sample records held in the browser. Same
 * interface as services/adminBackend.http.js.
 *
 * It filters every answer by the session's permissions, the way the PHP API
 * does, so the interface is already built for partial answers and 403s. That
 * is a rehearsal, not security: this code runs in the visitor's browser.
 */
import { can } from '../config/admin.js';
import { productStatusLabel } from '../config/adminProducts.js';
import { ORDER_STATUS_LABELS } from '../config/account.js';
import { repairStageLabel } from '../config/care.js';
import { todayInSriLanka } from '../utils/dates.js';
import { stockOf } from '../utils/adminProduct.js';
import { averageOf, buildTrend, lowStock, openRepairs, ordersByStatus, repairsByStage, revenueOf, salesByCategory, topProducts, unitsOf } from '../utils/adminMetrics.js';
import { db, findOrder, findRepair, need, notFound, ordersBetween, pause, recentOrders, recentRepairs, repairsBetween, session, setRole, stockRows } from './adminDb.js';
import { mockAdminCatalogue } from './mockAdminCatalogue.js';
import { mockAdminContent } from './mockAdminContent.js';
import { mockAdminOperations } from './mockAdminOperations.js';
import { mockAdminStaff } from './mockAdminStaff.js';

const OPEN_REPAIR_DAYS = 60; // sample repairs always finish sooner than this
const SEARCH_DAYS = 90;
const readIds = new Set();

function buildDashboard(range, now = new Date()) {
  const current = session();
  const allowed = permission => can(current, permission);
  const today = todayInSriLanka(now);
  // When the range ends today, the comparison stops at the same time of day, so part of a day is never compared with a whole one.
  const previousNow = range.to === today ? new Date(now.getTime() - range.days * 86400000) : now;
  const nowHour = range.to === today ? Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', hour12: false }).format(now)) % 24 : 23;
  const orders = ordersBetween(range.from, range.to, now);
  const before = ordersBetween(range.previous.from, range.previous.to, previousNow);
  const result = { range, generatedAt: now.toISOString(), currency: 'LKR', isSample: true, sales: null, orders: null, products: null, inventory: null, repairs: null, activity: [] };

  // Today is still running: say so on its point, or the last day looks like a fall in sales.
  const trend = measure => buildTrend(range, orders, before, measure, nowHour).map((point, index, list) => (range.to === today && range.days > 1 && index === list.length - 1 ? { ...point, label: `${point.label}, so far` } : point));

  if (allowed('revenue.view')) {
    result.sales = {
      revenue: { value: revenueOf(orders), previous: revenueOf(before) },
      average: { value: averageOf(orders), previous: averageOf(before) },
      trend: trend(revenueOf),
      byCategory: salesByCategory(orders),
    };
  }
  if (allowed('orders.view')) {
    result.orders = {
      total: { value: orders.length, previous: before.length },
      byStatus: ordersByStatus(orders),
      trend: trend(list => list.length),
      recent: orders.slice(-40).reverse().map(({ lines, history, address, ...order }) => ({ ...order, statusLabel: ORDER_STATUS_LABELS[order.status] })),
    };
  }
  if (allowed('products.view')) {
    const published = [...db.products.values()].filter(product => product.status === 'published');
    result.products = {
      listed: published.length,
      inStock: published.filter(product => product.variants.some(variant => variant.active && stockOf(variant) > 0)).length,
      units: { value: unitsOf(orders), previous: unitsOf(before) },
      top: topProducts(orders).map(item => (allowed('revenue.view') ? item : { ...item, revenue: null })),
    };
  }
  if (allowed('inventory.view')) {
    const low = lowStock(stockRows());
    result.inventory = { low: low.filter(item => item.quantity > 0).length, out: low.filter(item => item.quantity === 0).length, items: low };
  }
  if (allowed('repairs.view')) {
    const open = openRepairs(recentRepairs(OPEN_REPAIR_DAYS, now));
    result.repairs = {
      received: { value: repairsBetween(range.from, range.to, now).length, previous: repairsBetween(range.previous.from, range.previous.to, previousNow).length },
      open: open.length,
      awaitingApproval: open.filter(item => item.status === 'customer-approval').length,
      ready: open.filter(item => item.status === 'ready-for-collection').length,
      byStage: repairsByStage(open).filter(stage => stage.id !== 'completed'),
    };
  }
  result.activity = buildActivity(allowed, now);
  return result;
}

/** The latest five orders and three repair requests, newest first. Not affected by the date range. */
function buildActivity(allowed, now) {
  const items = [];
  if (allowed('orders.view')) {
    for (const order of recentOrders(3, now).slice(-5)) items.push({ id: `order-${order.reference}`, kind: 'order', text: `Order ${order.reference} placed`, detail: `${order.customer} · ${order.itemCount} ${order.itemCount === 1 ? 'item' : 'items'}`, at: order.createdAt, record: { type: 'order', id: order.reference } });
  }
  if (allowed('repairs.view')) {
    for (const repair of recentRepairs(10, now).slice(-3)) items.push({ id: `repair-${repair.reference}`, kind: 'repair', text: `Repair ${repair.reference} received`, detail: repair.device, at: repair.createdAt, record: { type: 'repair', id: repair.reference } });
  }
  return items.sort((a, b) => b.at.localeCompare(a.at));
}

function notifications(now = new Date()) {
  const current = session();
  const list = [];
  if (can(current, 'inventory.view')) {
    const low = lowStock(stockRows());
    const out = low.filter(item => item.quantity === 0).length;
    list.push({ id: 'stock-out', kind: 'stock', title: `${out} items are out of stock`, detail: 'Sample stock, by SKU', section: 'inventory' });
    list.push({ id: 'stock-low', kind: 'stock', title: `${low.length - out} items are running low`, detail: 'Sample stock, by SKU', section: 'inventory' });
  }
  if (can(current, 'repairs.view')) {
    for (const repair of recentRepairs(OPEN_REPAIR_DAYS, now).filter(item => item.status === 'ready-for-collection').slice(-2)) {
      list.push({ id: `ready-${repair.reference}`, kind: 'repair', title: `${repair.reference} is ready for collection`, detail: repair.device, record: { type: 'repair', id: repair.reference } });
    }
  }
  if (can(current, 'orders.view')) {
    for (const order of recentOrders(2, now).filter(item => item.status === 'placed').slice(-3).reverse()) {
      list.push({ id: `new-${order.reference}`, kind: 'order', title: `${order.reference} needs confirming`, detail: order.customer, record: { type: 'order', id: order.reference } });
    }
  }
  return list.map(item => ({ ...item, read: readIds.has(item.id) }));
}

function search(query, now = new Date()) {
  const current = session();
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const matches = text => words.every(word => text.toLowerCase().includes(word));
  const groups = [];
  const add = (id, label, items) => { if (items.length) groups.push({ id, label, items: items.slice(0, 5) }); };
  if (can(current, 'orders.view')) {
    add('orders', 'Orders', recentOrders(SEARCH_DAYS, now).reverse().filter(item => matches(`${item.reference} ${item.customer}`))
      .map(item => ({ title: item.reference, detail: `${item.customer} · ${ORDER_STATUS_LABELS[item.status]}`, record: { type: 'order', id: item.reference } })));
  }
  if (can(current, 'products.view')) {
    add('products', 'Products', [...db.products.values()].filter(item => matches(`${item.name} ${item.variants.map(variant => variant.sku).join(' ')}`))
      .map(item => ({ title: item.name, detail: `${item.variants[0].sku} · ${productStatusLabel(item.status)}`, record: { type: 'product', id: item.id } })));
  }
  if (can(current, 'repairs.view')) {
    add('repairs', 'Repairs', recentRepairs(SEARCH_DAYS, now).reverse().filter(item => matches(`${item.reference} ${item.customer} ${item.device}`))
      .map(item => ({ title: item.reference, detail: `${item.device} · ${repairStageLabel(item.status)}`, record: { type: 'repair', id: item.reference } })));
  }
  return groups;
}

function record(type, id) {
  let found = null;
  if (type === 'order') { need('orders.view'); found = findOrder(id); if (found) found = { ...found, statusLabel: ORDER_STATUS_LABELS[found.status] }; }
  if (type === 'repair') { need('repairs.view'); found = findRepair(id); if (found) found = { ...found, statusLabel: repairStageLabel(found.status) }; }
  if (type === 'product') {
    if (!can(session(), 'inventory.view')) need('products.view');
    const product = db.products.get(id);
    const prices = product?.variants.map(variant => variant.price).filter(Boolean) || [];
    if (product) found = { id, slug: product.slug, name: product.name, status: product.status, statusLabel: productStatusLabel(product.status), sku: product.variants[0].sku, variantCount: product.variants.length, quantity: product.variants.reduce((sum, variant) => sum + stockOf(variant), 0), price: prices.length ? Math.min(...prices) : null, currency: 'LKR' };
  }
  if (!found) throw notFound('record');
  return structuredClone({ type, ...found, isSample: true });
}

export const mockAdminBackend = {
  ...mockAdminCatalogue,
  ...mockAdminOperations,
  ...mockAdminContent,
  ...mockAdminStaff,
  repairPhotoUrl: () => null, // sample requests have no photos
  async getSession() { await pause(); return session(); },
  async getDashboard(range, signal) { await pause(signal); need('dashboard.view'); return buildDashboard(range); },
  async search(query, signal) { await pause(signal); return search(query); },
  async getRecord(type, id, signal) { await pause(signal); return record(type, id); },
  async listNotifications() { await pause(); return notifications(); },
  async markNotificationsRead(ids) { ids.forEach(id => readIds.add(id)); },
  /** Preview only: try the interface as another proposed role. There is no such endpoint. */
  async previewRole(id) { setRole(id); return session(); },
};
