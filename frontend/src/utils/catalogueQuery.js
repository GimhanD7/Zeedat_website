/*
 * Catalogue URL state. The query string is the single source of truth for
 * filters, sorting, view and page, so every result set has a shareable URL.
 *
 *   #/shop/smartphones?brand=brand-a,brand-b&availability=in-stock&storage=256-gb
 *     &min=50000&max=150000&sort=price-asc&view=list&page=2
 *
 * Pure functions only: parse -> state, state -> canonical query string, and
 * immutable helpers for toggling filters. Unknown parameters are ignored and
 * malformed values are dropped, so a hand-edited URL never breaks the page.
 */
import { DEFAULT_SORT, DEFAULT_VIEW, SORT_OPTIONS, VIEW_MODES } from '../config/catalogue.js';
import { formatPrice } from './formatPrice.js';

/** Parameter names the catalogue owns; specification filter keys must avoid them. */
export const RESERVED_PARAMS = ['brand', 'availability', 'min', 'max', 'sort', 'view', 'page', 'q'];

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_VALUES = 20;
const MAX_PRICE = 100_000_000;

export function emptyCatalogueState() {
  return { brands: [], availability: [], specs: {}, minPrice: null, maxPrice: null, sort: DEFAULT_SORT, view: DEFAULT_VIEW, page: 1 };
}

function list(value) {
  if (!value) return [];
  const values = value.split(',').map(item => item.trim().toLowerCase()).filter(item => SLUG.test(item));
  return [...new Set(values)].slice(0, MAX_VALUES);
}

function amount(value) {
  if (value === null || value === '' || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number <= MAX_PRICE ? number : null;
}

/**
 * @param {string} queryString  e.g. 'brand=brand-a&page=2' (no leading '?')
 * @param {{ specKeys?: string[] }} options  specification keys valid for the current category
 */
export function parseCatalogueQuery(queryString = '', { specKeys = [] } = {}) {
  const params = new URLSearchParams(queryString);
  const state = emptyCatalogueState();
  state.brands = list(params.get('brand'));
  state.availability = list(params.get('availability'));
  for (const key of specKeys) {
    if (RESERVED_PARAMS.includes(key)) continue;
    const values = list(params.get(key));
    if (values.length) state.specs[key] = values;
  }
  let min = amount(params.get('min'));
  let max = amount(params.get('max'));
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  state.minPrice = min;
  state.maxPrice = max;
  const sort = params.get('sort');
  if (SORT_OPTIONS.some(option => option.value === sort)) state.sort = sort;
  const view = params.get('view');
  if (VIEW_MODES.includes(view)) state.view = view;
  const page = amount(params.get('page'));
  if (page && page >= 1) state.page = page;
  return state;
}

/** Canonical query string (stable order, sorted values, defaults omitted). Commas stay readable. */
export function serializeCatalogueQuery(state, { specKeys = Object.keys(state.specs || {}) } = {}) {
  const parts = [];
  const add = (key, values) => {
    const clean = [...new Set(values)].sort();
    if (clean.length) parts.push(`${key}=${clean.map(encodeURIComponent).join(',')}`);
  };
  add('brand', state.brands || []);
  add('availability', state.availability || []);
  for (const key of specKeys) add(key, state.specs?.[key] || []);
  if (state.minPrice !== null && state.minPrice !== undefined) parts.push(`min=${state.minPrice}`);
  if (state.maxPrice !== null && state.maxPrice !== undefined) parts.push(`max=${state.maxPrice}`);
  if (state.sort && state.sort !== DEFAULT_SORT) parts.push(`sort=${state.sort}`);
  if (state.view && state.view !== DEFAULT_VIEW) parts.push(`view=${state.view}`);
  if (state.page > 1) parts.push(`page=${state.page}`);
  return parts.join('&');
}

/**
 * Drops values the catalogue does not know (a mistyped or outdated link), so
 * the canonical URL only ever lists real brands, states and options.
 * @param {{ brands: string[], availability: string[], specs: Record<string, string[]> }} allowed
 */
export function sanitizeCatalogueState(state, allowed) {
  const keep = (values, list) => values.filter(value => list.includes(value));
  const specs = {};
  for (const [key, values] of Object.entries(state.specs)) {
    const valid = keep(values, allowed.specs[key] || []);
    if (valid.length) specs[key] = valid;
  }
  return { ...state, brands: keep(state.brands, allowed.brands), availability: keep(state.availability, allowed.availability), specs };
}

/* ---------- Immutable updates (every filter change returns to page 1) ---------- */

function toggleIn(values, value) {
  return values.includes(value) ? values.filter(item => item !== value) : [...values, value];
}

/** group: 'brands' | 'availability' | a specification key. */
export function toggleFilter(state, group, value) {
  if (group === 'brands' || group === 'availability') return { ...state, [group]: toggleIn(state[group], value), page: 1 };
  const next = toggleIn(state.specs[group] || [], value);
  const specs = { ...state.specs, [group]: next };
  if (!next.length) delete specs[group];
  return { ...state, specs, page: 1 };
}

export function setPriceRange(state, minPrice, maxPrice) {
  let min = Number.isFinite(minPrice) && minPrice >= 0 ? Math.floor(minPrice) : null;
  let max = Number.isFinite(maxPrice) && maxPrice >= 0 ? Math.floor(maxPrice) : null;
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  return { ...state, minPrice: min, maxPrice: max, page: 1 };
}

export const setSort = (state, sort) => ({ ...state, sort: SORT_OPTIONS.some(option => option.value === sort) ? sort : DEFAULT_SORT, page: 1 });
export const setView = (state, view) => ({ ...state, view: VIEW_MODES.includes(view) ? view : DEFAULT_VIEW });
export const setPage = (state, page) => ({ ...state, page: Math.max(1, Math.floor(page) || 1) });

/** Removes every filter but keeps sort and view. */
export function clearFilters(state) {
  return { ...emptyCatalogueState(), sort: state.sort, view: state.view };
}

export function countActiveFilters(state) {
  const specCount = Object.values(state.specs || {}).reduce((total, values) => total + values.length, 0);
  const price = state.minPrice !== null || state.maxPrice !== null ? 1 : 0;
  return state.brands.length + state.availability.length + specCount + price;
}

/* ---------- Active filter chips ---------- */

function priceChipLabel(min, max, currency) {
  if (min !== null && max !== null) return `${formatPrice(min, currency)} – ${formatPrice(max, currency)}`;
  if (min !== null) return `From ${formatPrice(min, currency)}`;
  return `Up to ${formatPrice(max, currency)}`;
}

/** Builds removable chips for every active filter, labelled from the facets. */
export function activeFilterChips(state, facets, currency) {
  const label = (options, value) => options?.find(option => option.value === value)?.label || value;
  const chips = [
    ...state.brands.map(value => ({ id: `brand-${value}`, group: 'brands', value, label: label(facets?.brands, value) })),
    ...state.availability.map(value => ({ id: `availability-${value}`, group: 'availability', value, label: label(facets?.availability, value) })),
  ];
  for (const [key, values] of Object.entries(state.specs)) {
    const facet = facets?.specs.find(item => item.key === key);
    for (const value of values) chips.push({ id: `${key}-${value}`, group: key, value, label: `${facet?.label || key}: ${label(facet?.options, value)}` });
  }
  if (state.minPrice !== null || state.maxPrice !== null) chips.push({ id: 'price', group: 'price', label: priceChipLabel(state.minPrice, state.maxPrice, currency) });
  return chips;
}
