/*
 * Calendar dates (YYYY-MM-DD) for appointment requests, in Sri Lanka time so
 * "today" is right for the service centre wherever the customer is.
 */
const inColombo = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' });
const longDate = new Intl.DateTimeFormat('en-LK', { dateStyle: 'full', timeZone: 'UTC' });

export function todayInSriLanka(now = new Date()) {
  const parts = Object.fromEntries(inColombo.formatToParts(now).map(part => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** True for a real calendar date written as YYYY-MM-DD (2026-02-30 is not one). */
export function isCalendarDate(value) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(value ?? ''))) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(value, days) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 'Monday, 14 December 2026' style label for a YYYY-MM-DD date. */
export const formatCalendarDate = value => (isCalendarDate(value) ? longDate.format(new Date(`${value}T00:00:00Z`)) : null);

/** The current Sri Lanka time as YYYY-MM-DDTHH:MM, the form campaign times are kept in. */
export function nowInSriLanka(now = new Date()) {
  return `${todayInSriLanka(now)}T${new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now)}`;
}

/* Instants (ISO strings) shown in Sri Lanka time, for staff screens. */
const shortDateTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Colombo', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
export const formatShortDateTime = iso => (iso ? shortDateTime.format(new Date(iso)) : null);
