/*
 * Client-side catalogue engine used by the sample-data service. It mirrors
 * what the catalogue API will do on the server (filter, facet, sort, page),
 * so the response shape stays the same when the API replaces it.
 *
 * Facet counts are disjunctive: each group's counts apply every other active
 * filter but not the group's own selections, so choosing "Brand A" still
 * shows how many products "Brand B" would add.
 */
import { AVAILABILITY } from '../config/catalogue.js';

const byValue = list => new Map(list.map(item => [item.value, item]));

/** Products in a category (and optional sub-category, matched by primary sub-category or tag). */
export function scopeProducts(products, { category = null, sub = null } = {}) {
  return products.filter(item => (!category || item.category === category)
    && (!sub || item.subcategory === sub || item.tags?.includes(sub)));
}

function predicates(state, specFilters) {
  const checks = {
    brands: state.brands.length ? item => state.brands.includes(item.brand) : null,
    availability: state.availability.length ? item => state.availability.includes(item.availability) : null,
    price: state.minPrice !== null || state.maxPrice !== null
      ? item => typeof item.price === 'number'
        && (state.minPrice === null || item.price >= state.minPrice)
        && (state.maxPrice === null || item.price <= state.maxPrice)
      : null,
  };
  for (const filter of specFilters) {
    const selected = state.specs[filter.key];
    checks[`spec:${filter.key}`] = selected?.length ? item => selected.includes(item.specs?.[filter.key]) : null;
  }
  return checks;
}

function applyAll(items, checks, except = null) {
  const active = Object.entries(checks).filter(([name, check]) => check && name !== except).map(([, check]) => check);
  return active.length ? items.filter(item => active.every(check => check(item))) : items;
}

function countBy(items, read) {
  const counts = new Map();
  for (const item of items) {
    const value = read(item);
    if (value !== undefined && value !== null) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}

/**
 * Options present in the scope, in config order, with counts under the other
 * active filters. Selected values are always kept so they can be removed.
 */
function facetOptions(definitions, scopeCounts, counts, selected) {
  return definitions
    .filter(option => scopeCounts.has(option.value) || selected.includes(option.value))
    .map(option => ({ value: option.value, label: option.label, count: counts.get(option.value) || 0, selected: selected.includes(option.value) }));
}

export function sortProducts(items, sort) {
  const name = (a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id);
  const price = direction => (a, b) => {
    const aKnown = typeof a.price === 'number';
    const bKnown = typeof b.price === 'number';
    if (aKnown !== bKnown) return aKnown ? -1 : 1; // unknown prices always last
    return (aKnown ? direction * (a.price - b.price) : 0) || name(a, b);
  };
  const comparators = {
    popular: (a, b) => (b.popularity ?? -1) - (a.popularity ?? -1) || name(a, b),
    newest: (a, b) => String(b.releasedAt || '').localeCompare(String(a.releasedAt || '')) || name(a, b),
    'price-asc': price(1),
    'price-desc': price(-1),
  };
  return [...items].sort(comparators[sort] || comparators.popular);
}

export function paginate(items, page, pageSize) {
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, pageCount, start: items.length ? start + 1 : 0, end: Math.min(start + pageSize, items.length) };
}

/**
 * @param {object[]} products  raw catalogue records
 * @param {{ category?, sub?, state, specFilters?, brands?, pageSize }} request
 *   brands: [{ slug, name }] for facet labels
 */
export function queryCatalogue(products, { category = null, sub = null, state, specFilters = [], brands = [], pageSize }) {
  const scope = scopeProducts(products, { category, sub });
  const checks = predicates(state, specFilters);
  const matches = applyAll(scope, checks);

  const brandDefinitions = brands.map(brand => ({ value: brand.slug, label: brand.name }));
  const availabilityDefinitions = AVAILABILITY.map(({ value, label }) => ({ value, label }));

  const facets = {
    brands: facetOptions(brandDefinitions, countBy(scope, item => item.brand), countBy(applyAll(scope, checks, 'brands'), item => item.brand), state.brands),
    availability: facetOptions(availabilityDefinitions, countBy(scope, item => item.availability), countBy(applyAll(scope, checks, 'availability'), item => item.availability), state.availability),
    specs: specFilters.map(filter => {
      const read = item => item.specs?.[filter.key];
      const options = facetOptions(filter.options, countBy(scope, read), countBy(applyAll(scope, checks, `spec:${filter.key}`), read), state.specs[filter.key] || []);
      return { key: filter.key, label: filter.label, options };
    }).filter(facet => facet.options.length > 1 || facet.options.some(option => option.selected)),
    price: (() => {
      const prices = applyAll(scope, checks, 'price').map(item => item.price).filter(value => typeof value === 'number');
      return prices.length ? { min: Math.min(...prices), max: Math.max(...prices) } : null;
    })(),
  };

  const sorted = sortProducts(matches, state.sort);
  const pageResult = paginate(sorted, state.page, pageSize);
  return { ...pageResult, total: matches.length, scopeTotal: scope.length, facets };
}

/** Lookup helper for labels of selected values (used by active filter chips). */
export function optionLabel(facetList, value) {
  return byValue(facetList).get(value)?.label || value;
}
