/*
 * SAMPLE STORE ACTIVITY for the admin dashboard (Module 11). Entirely made up:
 * these are not ZEEDAT's orders, customers, revenue, stock or repairs.
 *
 * Orders and repairs are generated from the calendar date with a fixed seed, so
 * a given day always has the same records and the dashboard has data up to
 * today whenever it is opened. Products and prices come from the sample
 * catalogue. Read only through services/adminService.js.
 */
import { DEVICE_TYPES, REPAIR_STAGES } from '../config/care.js';
import { addDays, todayInSriLanka } from '../utils/dates.js';
import { SAMPLE_DEVICES } from './careData.js';
import { sampleProducts } from './products.js';

/** Stock at or below this counts as low. A sample value: the owner sets the real level per product. */
export const SAMPLE_REORDER_LEVEL = 5;

/** Small deterministic random generator seeded from text. */
export function seeded(text) {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6D2B79F5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (value, size = 2) => String(value).padStart(size, '0');
const compactDate = date => date.slice(2).replaceAll('-', '');
const at = (date, hour, minute) => `${date}T${pad(hour)}:${pad(minute)}:00+05:30`;
const ageInDays = (date, today) => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / 86400000);

// Cheaper and more popular products sell more often.
const weights = sampleProducts.map(item => (item.popularity + 10) / Math.sqrt(item.price));
const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
function pickProduct(random) {
  let target = random() * totalWeight;
  for (let index = 0; index < weights.length; index += 1) { target -= weights[index]; if (target <= 0) return sampleProducts[index]; }
  return sampleProducts.at(-1);
}

function orderStatus(age, fulfilment, chance) {
  if (chance < 0.05) return 'cancelled';
  const steps = fulfilment === 'pickup' ? ['placed', 'confirmed', 'packed', 'ready-for-pickup', 'collected'] : ['placed', 'confirmed', 'packed', 'dispatched', 'delivered'];
  return steps[Math.min(steps.length - 1, Math.floor(age * 0.9 + chance * 1.6))];
}

export function sampleOrdersFor(date, today = todayInSriLanka()) {
  const random = seeded(`orders-${date}`);
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay();
  const count = Math.round(5 + (weekday === 0 || weekday === 6 ? 4 : 0) + random() * 6);
  return Array.from({ length: count }, (_, index) => {
    const lines = Array.from({ length: 1 + Math.floor(random() ** 2 * 3) }, () => {
      const product = pickProduct(random);
      return { productId: product.id, name: product.name, category: product.category, quantity: product.price < 15000 && random() > 0.6 ? 2 : 1, unitPrice: product.price };
    });
    const fulfilment = random() < 0.75 ? 'delivery' : 'pickup';
    const createdAt = at(date, 8 + Math.floor(random() * 14), Math.floor(random() * 60));
    return {
      reference: `SAMPLE-${compactDate(date)}-${pad(index + 1)}`, date, createdAt, fulfilment,
      customer: `Sample customer ${pad(1 + Math.floor(random() * 240), 3)}`,
      status: orderStatus(ageInDays(date, today), fulfilment, random()),
      lines,
      itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
      total: lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
      currency: 'LKR',
    };
  });
}

const devices = DEVICE_TYPES.flatMap(type => (SAMPLE_DEVICES[type.value] || []).flatMap(brand => brand.models.map(model => ({ type: type.label, device: `${brand.label} ${model}` }))));

export function sampleRepairsFor(date, today = todayInSriLanka()) {
  const random = seeded(`repairs-${date}`);
  return Array.from({ length: Math.floor(random() * 3.4) }, (_, index) => {
    const device = devices[Math.floor(random() * devices.length)];
    const pace = 0.15 + random() * 0.6;
    const createdAt = at(date, 9 + Math.floor(random() * 9), Math.floor(random() * 60));
    const status = random() < 0.06 ? 'cancelled' : REPAIR_STAGES[Math.min(REPAIR_STAGES.length - 1, Math.floor(ageInDays(date, today) * pace))].id;
    return { reference: `REPAIR-${compactDate(date)}-${index + 1}`, date, createdAt, customer: `Sample customer ${pad(1 + Math.floor(random() * 240), 3)}`, deviceType: device.type, device: device.device, status };
  });
}

/** Records from..to (both included), oldest first, never later than `now`. */
export function collect(generate, from, to, now = new Date()) {
  const today = todayInSriLanka(now);
  const list = [];
  for (let date = from; date <= to; date = addDays(date, 1)) list.push(...generate(date, today));
  return list.filter(item => Date.parse(item.createdAt) <= now.getTime()).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
