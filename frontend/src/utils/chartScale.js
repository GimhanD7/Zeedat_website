/* Axis and number helpers for the admin charts. */

/** Clean axis ticks from 0 to at least `max` (1, 2, 2.5 or 5 times a power of ten). */
export function niceTicks(max, count = 4, { integer = false } = {}) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].find(factor => factor * power >= raw - 1e-9) * power;
  if (integer) step = Math.max(1, Math.ceil(step));
  const ticks = [];
  for (let value = 0; value < max + step; value += step) { ticks.push(Number(value.toPrecision(12))); if (value >= max) break; }
  return ticks;
}

/** 950 -> "950", 12400 -> "12.4K", 4250000 -> "4.25M". */
export function formatCompact(value) {
  if (Math.abs(value) < 10000) return new Intl.NumberFormat('en', { maximumFractionDigits: 0 }).format(value);
  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: Math.abs(value) >= 1e6 ? 2 : 1 }).format(value);
}

/** Percentage change, or null when there is nothing to compare with. */
export function percentChange(value, previous) {
  return typeof previous === 'number' && previous > 0 && typeof value === 'number' ? ((value - previous) / previous) * 100 : null;
}
