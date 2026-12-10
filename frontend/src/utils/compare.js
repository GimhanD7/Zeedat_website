/*
 * Builds the side-by-side comparison from structured data only: the summary
 * rows (price, availability) and the category specification templates
 * (config/productDetail.js SPEC_TEMPLATES via utils/productSpecs.js).
 * No scores, ratings or "winner" judgements are derived; rows simply show
 * where the products differ.
 */
import { availabilityLabel } from '../config/catalogue.js';
import { buildSpecGroups } from './productSpecs.js';
import { defaultVariant } from './variants.js';

/** Value states besides a plain string. */
export const NOT_LISTED = undefined; // the row does not apply to this product
const TBC = null; // applies, value to be confirmed

/** Every option a product offers on one axis, e.g. 'Graphite, Silver'. Undefined when it has no such axis. */
function axisOptionsLabel(product, key) {
  const axis = product.variantAxes?.find(item => item.key === key);
  if (!axis) return undefined;
  const offered = new Set((product.variants || []).map(variant => variant.options?.[key]));
  return axis.options.filter(option => offered.has(option.value)).map(option => option.label).join(', ') || TBC;
}

/** Price summary: the default variant's price, `from` when options are priced differently. */
export function priceSummary(product) {
  const prices = (product.variants || []).map(variant => variant.price).filter(price => typeof price === 'number');
  const amount = typeof product.price === 'number' ? product.price : prices.length ? Math.min(...prices) : null;
  return {
    amount,
    compareAt: typeof product.compareAt === 'number' ? product.compareAt : null,
    currency: product.currency || null,
    from: new Set(prices).size > 1,
  };
}

/** Comparable form of a cell value: case and spacing do not count as a difference. */
function sameKey(value) {
  if (value === undefined) return '\u0000not-listed';
  if (value === null) return '\u0000tbc';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value).trim().toLowerCase().replace(/\s+/g, ' ');
}

const differs = values => values.length > 1 && new Set(values.map(sameKey)).size > 1;

/**
 * @param products card/detail products in column order (same compare group).
 * @returns {{ groups: { title, rows: { id, label, kind, values, differs }[] }[], rowCount, differenceCount }}
 * kind: 'price' (values are priceSummary objects), 'availability' (availability
 * codes) or 'text' (string | null = to be confirmed | undefined = not listed).
 */
export function buildComparison(products = []) {
  const summary = {
    title: 'Summary',
    rows: [
      { id: 'summary:price', label: 'Price', kind: 'price', values: products.map(priceSummary) },
      { id: 'summary:availability', label: 'Availability', kind: 'availability', values: products.map(product => product.availability || TBC) },
    ],
  };

  // Union of every product's specification rows, in first-seen template order.
  const groups = new Map();
  products.forEach((product, column) => {
    for (const group of buildSpecGroups(product, defaultVariant(product))) {
      if (!groups.has(group.title)) groups.set(group.title, new Map());
      const rows = groups.get(group.title);
      for (const row of group.rows) {
        if (!rows.has(row.key)) rows.set(row.key, { id: `${group.title}:${row.key}`, label: row.label, kind: 'text', values: products.map(() => NOT_LISTED) });
        // Option axes list everything the product offers, not just the default option.
        const options = axisOptionsLabel(product, row.key);
        rows.get(row.key).values[column] = options !== undefined ? options : row.value;
      }
    }
  });

  const all = [summary, ...[...groups].map(([title, rows]) => ({ title, rows: [...rows.values()] }))]
    .map(group => ({ ...group, rows: group.rows.map(row => ({ ...row, differs: differs(row.kind === 'availability' ? row.values.map(availabilityLabel) : row.values) })) }));
  const rows = all.flatMap(group => group.rows);
  return { groups: all, rowCount: rows.length, differenceCount: rows.filter(row => row.differs).length };
}

/** Keeps only differing rows (and drops groups left empty). */
export function onlyDifferences(groups) {
  return groups.map(group => ({ ...group, rows: group.rows.filter(row => row.differs) })).filter(group => group.rows.length > 0);
}
