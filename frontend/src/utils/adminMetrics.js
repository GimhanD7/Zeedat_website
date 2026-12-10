/*
 * Dashboard arithmetic over order, repair and stock records. The PHP API will
 * run the same sums in SQL and return the same shape (docs/admin.md).
 *
 * Revenue = the total of orders placed in the period, leaving out cancelled
 * orders and before delivery fees and discounts. Order counts include
 * cancelled orders.
 */
import { ORDER_STATUS_LABELS } from '../config/account.js';
import { REPAIR_STAGES, isRepairOpen, repairStageLabel } from '../config/care.js';
import { navCategories } from '../config/navigation.js';
import { buildBuckets } from './dateRange.js';

const sum = (list, read) => list.reduce((total, item) => total + read(item), 0);
export const keptOrders = orders => orders.filter(order => order.status !== 'cancelled');
export const revenueOf = orders => sum(keptOrders(orders), order => order.total);
export const averageOf = orders => { const kept = keptOrders(orders); return kept.length ? Math.round(revenueOf(orders) / kept.length) : null; };
export const unitsOf = orders => sum(keptOrders(orders), order => order.itemCount);

const hourOf = order => Number(order.createdAt.slice(11, 13)); // timestamps carry the +05:30 offset
const inBucket = (order, from, to, hour) => order.date >= from && order.date <= to && (hour === undefined || hourOf(order) === hour);

/** One point per bucket; `current` is null for hours that have not happened yet. */
export function buildTrend(range, orders, previousOrders, measure, nowHour = 23) {
  return buildBuckets(range).map(bucket => {
    const future = bucket.hour !== undefined && bucket.hour > nowHour;
    return {
      tick: bucket.tick, label: bucket.label, previousLabel: bucket.previousLabel,
      current: future ? null : measure(orders.filter(order => inBucket(order, bucket.from, bucket.to, bucket.hour))),
      previous: future ? null : measure(previousOrders.filter(order => inBucket(order, bucket.previousFrom, bucket.previousTo, bucket.hour))),
    };
  });
}

export function salesByCategory(orders) {
  const totals = new Map(navCategories.map(category => [category.slug, { id: category.slug, label: category.label, value: 0, units: 0 }]));
  for (const order of keptOrders(orders)) for (const line of order.lines) {
    const entry = totals.get(line.category);
    if (entry) { entry.value += line.quantity * line.unitPrice; entry.units += line.quantity; }
  }
  return [...totals.values()].sort((a, b) => b.value - a.value);
}

export function topProducts(orders, limit = 5) {
  const totals = new Map();
  for (const order of keptOrders(orders)) for (const line of order.lines) {
    const entry = totals.get(line.productId) || { id: line.productId, name: line.name, units: 0, revenue: 0 };
    entry.units += line.quantity; entry.revenue += line.quantity * line.unitPrice;
    totals.set(line.productId, entry);
  }
  return [...totals.values()].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, limit);
}

export const ordersByStatus = orders => Object.entries(ORDER_STATUS_LABELS).map(([id, label]) => ({ id, label, value: orders.filter(order => order.status === id).length }));
export const repairsByStage = repairs => REPAIR_STAGES.map(stage => ({ id: stage.id, label: repairStageLabel(stage.id), value: repairs.filter(repair => repair.status === stage.id).length }));
export const openRepairs = repairs => repairs.filter(repair => isRepairOpen(repair.status));

/** Lowest first; out-of-stock products lead the list. */
export const lowStock = stock => stock.filter(item => item.quantity <= item.reorderLevel).sort((a, b) => a.quantity - b.quantity || a.name.localeCompare(b.name));
