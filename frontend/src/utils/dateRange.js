/*
 * Reporting date ranges: presets, custom ranges, the period they compare with
 * and the buckets a chart plots. Dates are YYYY-MM-DD calendar days in Sri
 * Lanka time, and both ends are included.
 */
import { addDays, isCalendarDate, todayInSriLanka } from './dates.js';

export const RANGE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: '12m', label: '12 months' },
];
export const DEFAULT_PRESET = '30d';
export const MAX_RANGE_DAYS = 366;
/** Up to this many days a chart plots one point per day; longer ranges plot months. */
export const MAX_DAILY_POINTS = 92;

const DAY = 86400000;
const utc = value => Date.parse(`${value}T00:00:00Z`);
export const countDays = (from, to) => Math.round((utc(to) - utc(from)) / DAY) + 1;

function presetStart(preset, today) {
  switch (preset) {
    case 'today': return today;
    case '7d': return addDays(today, -6);
    case '90d': return addDays(today, -89);
    case '12m': { // the current month so far and the 11 full months before it
      const [year, month] = today.split('-').map(Number);
      return new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 10);
    }
    default: return addDays(today, -29);
  }
}

function complete(preset, from, to) {
  const days = countDays(from, to);
  return { preset, from, to, days, previous: { from: addDays(from, -days), to: addDays(from, -1) } };
}

export function presetRange(preset = DEFAULT_PRESET, today = todayInSriLanka()) {
  const known = RANGE_PRESETS.some(item => item.id === preset) ? preset : DEFAULT_PRESET;
  return complete(known, presetStart(known, today), today);
}

/** Messages by field id for a custom range; empty when it is valid. */
export function validateRange(from, to, today = todayInSriLanka()) {
  const errors = {};
  if (!isCalendarDate(from)) errors.from = 'Choose a start date.';
  if (!isCalendarDate(to)) errors.to = 'Choose an end date.';
  if (errors.from || errors.to) return errors;
  if (to > today) errors.to = 'Choose an end date that is today or earlier.';
  else if (from > to) errors.from = 'Choose a start date before the end date.';
  else if (countDays(from, to) > MAX_RANGE_DAYS) errors.from = `Choose a range of ${MAX_RANGE_DAYS} days or fewer.`;
  return errors;
}

/** Reads ?range=7d or ?from=…&to=…; anything invalid falls back to the default preset. */
export function readRange(params, today = todayInSriLanka()) {
  const from = params.get('from');
  const to = params.get('to');
  if (from && to && !Object.keys(validateRange(from, to, today)).length) return complete('custom', from, to);
  return presetRange(params.get('range') || DEFAULT_PRESET, today);
}

export function writeRange(params, range) {
  const next = new URLSearchParams(params);
  for (const key of ['range', 'from', 'to']) next.delete(key);
  if (range.preset === 'custom') { next.set('from', range.from); next.set('to', range.to); }
  else if (range.preset !== DEFAULT_PRESET) next.set('range', range.preset);
  return next;
}

const format = options => { const formatter = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }); return value => formatter.format(new Date(utc(value))); };
export const formatDay = format({ day: 'numeric', month: 'short' });
const formatDayYear = format({ day: 'numeric', month: 'short', year: 'numeric' });
const formatMonth = format({ month: 'short' });

export function formatSpan(from, to) {
  if (from === to) return formatDayYear(from);
  return from.slice(0, 4) === to.slice(0, 4) ? `${formatDay(from)} – ${formatDayYear(to)}` : `${formatDayYear(from)} – ${formatDayYear(to)}`;
}

/**
 * Chart buckets for a range: 24 hours for one day, days up to
 * MAX_DAILY_POINTS, then calendar months. Each has the matching stretch of the
 * previous period (same length, shifted back), so the two series always add up
 * to the headline totals. `tick` is the axis label, `label` the full one.
 */
export function buildBuckets({ from, to, days }) {
  const bucket = (start, end, tick) => ({
    from: start, to: end, tick, label: formatSpan(start, end),
    previousFrom: addDays(start, -days), previousTo: addDays(end, -days), previousLabel: formatSpan(addDays(start, -days), addDays(end, -days)),
  });
  if (days === 1) {
    return Array.from({ length: 24 }, (_, hour) => {
      const clock = `${String(hour).padStart(2, '0')}:00`;
      const base = bucket(from, to, clock);
      return { ...base, hour, label: `${base.label}, ${clock}`, previousLabel: `${base.previousLabel}, ${clock}` };
    });
  }
  if (days <= MAX_DAILY_POINTS) return Array.from({ length: days }, (_, index) => { const day = addDays(from, index); return bucket(day, day, formatDay(day)); });
  const buckets = [];
  for (let start = from; start <= to;) {
    const [year, month] = start.split('-').map(Number);
    const monthEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    const end = monthEnd < to ? monthEnd : to;
    buckets.push(bucket(start, end, formatMonth(start)));
    start = addDays(end, 1);
  }
  return buckets;
}
