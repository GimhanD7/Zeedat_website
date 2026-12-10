/*
 * Product form rules (Module 12), shared by the form and the mock backend.
 * The PHP API must apply the same rules itself: nothing checked here is
 * trusted by the server.
 *
 * A product always has at least one variant. A product without options has
 * exactly one, with `options: {}`; SKU, prices and stock live on variants.
 */
import { getSpecFilters } from '../config/catalogue.js';
import { SPEC_TEMPLATES } from '../config/productDetail.js';
import { MAX_VARIANTS, REQUIRED_SPECS, SKU_PATTERN } from '../config/adminProducts.js';
import { isCalendarDate } from './dates.js';
import { slugify } from './slug.js';

const text = value => String(value ?? '').trim();
const applies = (rule, subcategory) => (!rule.only || rule.only.includes(subcategory)) && !rule.except?.includes(subcategory);

/** '' -> null, '12,990' -> 12990, anything else that isn't a price -> NaN. */
export function parseAmount(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') return value;
  const compact = value.replace(/[\s,]/g, '');
  if (!compact) return null;
  return /^\d+(\.\d{1,2})?$/.test(compact) ? Number(compact) : Number.NaN;
}

export const isWhole = (value, min = 0) => Number.isInteger(value) && value >= min;

/**
 * Specification inputs for a category: groups of { key, label, store, kind,
 * options, required }. `store` is where the value lives: 'specs' (also a shop
 * filter, so it is a choice) or 'details' (free text).
 */
export function specFieldsFor(template, subcategory) {
  const required = new Set((REQUIRED_SPECS[template] || []).filter(rule => applies(rule, subcategory)).map(rule => rule.key));
  const filters = getSpecFilters(template);
  return (SPEC_TEMPLATES[template] || []).map(group => ({
    title: group.title,
    fields: group.rows.filter(row => ['facet', 'detail'].includes(row.source) && applies(row, subcategory)).map(row => ({
      key: row.key,
      label: row.label,
      store: row.source === 'facet' ? 'specs' : 'details',
      kind: row.source === 'facet' ? 'select' : 'text',
      options: row.source === 'facet' ? filters.find(filter => filter.key === row.key)?.options || [] : undefined,
      required: required.has(row.key),
    })),
  })).filter(group => group.fields.length > 0);
}

export const variantName = options => Object.values(options).join(' / ');
const skuPart = value => slugify(value).replace(/-/g, '').toUpperCase().slice(0, 8);

/** A readable SKU suggestion such as "SMA-BRANDA-GALAXY-GRAPHITE". Staff can change it. */
export function suggestSku({ category, brand, name }, options = {}) {
  const words = slugify(name || '').split('-').filter(Boolean).slice(0, 2).join('');
  return [skuPart(category || '').slice(0, 3), skuPart(brand || ''), words.toUpperCase().slice(0, 12), ...Object.values(options).map(skuPart)].filter(Boolean).join('-').slice(0, 40).replace(/-+$/, '');
}

const combine = axes => axes.reduce((combos, axis) => combos.flatMap(combo => axis.options.map(option => ({ ...combo, [axis.key]: option }))), [{}]);
const compatible = (a, b) => Object.keys(a).every(key => !(key in b) || a[key] === b[key]);
const same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => a[key] === b[key]);

/**
 * Variants for the current options. Existing variants keep their id, SKU,
 * prices and stock: first exact matches, then the closest one that doesn't
 * contradict (so adding or removing an option type doesn't start again).
 */
export function syncVariants(product) {
  const axes = product.axes.filter(axis => axis.key && axis.options.length);
  const unused = [...product.variants];
  const take = test => { const index = unused.findIndex(test); return index < 0 ? null : unused.splice(index, 1)[0]; };
  const combos = combine(axes).slice(0, MAX_VARIANTS + 1);
  const matched = combos.map(options => take(variant => same(variant.options, options)));
  const [first] = product.variants;
  return combos.map((options, index) => {
    const existing = matched[index] || take(variant => compatible(variant.options, options));
    if (existing) return { ...existing, options };
    return { id: null, sku: suggestSku(product, options), options, price: first?.price ?? '', promoPrice: '', reorderLevel: first?.reorderLevel ?? 5, stock: {}, active: true };
  });
}

export const stockOf = variant => Object.values(variant.stock || {}).reduce((sum, quantity) => sum + quantity, 0);
export const stockState = (quantity, reorderLevel) => (quantity <= 0 ? 'out' : quantity <= reorderLevel ? 'low' : 'in');

/** Saved variants that an edit would delete although they still hold stock. */
export const removedWithStock = (saved, next) => (saved?.variants || []).filter(variant => stockOf(variant) > 0 && !next.variants.some(item => item.id === variant.id));

/** 'none' | 'scheduled' | 'running' | 'ended' for a product with promotional prices. */
export function promoState(product, today) {
  if (!product.variants.some(variant => parseAmount(variant.promoPrice) > 0)) return 'none';
  if (product.promoFrom && today < product.promoFrom) return 'scheduled';
  if (product.promoTo && today > product.promoTo) return 'ended';
  return 'running';
}

export const emptyProduct = () => ({
  id: null, version: 0, status: 'draft', name: '', category: '', subcategory: '', brand: '', description: '', specs: {}, details: {},
  promoFrom: '', promoTo: '', warranty: { type: 'unset', months: '', provider: '', notes: '' }, axes: [],
  variants: [{ id: null, sku: '', options: {}, price: '', promoPrice: '', reorderLevel: 5, stock: {}, active: true }], images: [],
});

/** Copy for "Duplicate": a draft with no stock and no SKUs to clash. */
export function duplicateProduct(product) {
  return {
    ...structuredClone(product), id: null, version: 0, status: 'draft', name: `${product.name} (copy)`.slice(0, 120), promoFrom: '', promoTo: '',
    variants: product.variants.map(variant => ({ ...structuredClone(variant), id: null, sku: '', promoPrice: null, stock: {} })),
  };
}

/**
 * Errors by field id. A draft needs a name and category, and whatever is
 * filled in must be valid. `publish` also asks for everything shoppers need.
 * `template` is the category's specification template.
 */
export function validateProduct(product, { publish = false, template = product.category } = {}) {
  const errors = {};
  const add = (field, message) => { if (!(field in errors)) errors[field] = message; };
  const name = text(product.name);
  if (name.length < 3) add('name', 'Enter a product name with at least 3 characters.');
  if (name.length > 120) add('name', 'Use 120 characters or fewer for the name.');
  if (!product.category) add('category', 'Choose a category.');
  if (publish && !product.subcategory) add('subcategory', 'Choose a sub-category.');
  if (publish && !product.brand) add('brand', 'Choose a brand.');
  if (publish && text(product.description).length < 20) add('description', 'Describe the product in at least 20 characters.');
  if (text(product.description).length > 3000) add('description', 'Use 3,000 characters or fewer for the description.');

  if (publish && product.category) {
    for (const field of specFieldsFor(template, product.subcategory).flatMap(group => group.fields)) {
      if (field.required && !text(product[field.store]?.[field.key])) add(`spec-${field.key}`, `${field.kind === 'select' ? 'Choose' : 'Enter'} a value for “${field.label}”.`);
    }
  }

  const axisKeys = product.axes.map(axis => axis.key);
  product.axes.forEach((axis, index) => {
    if (!axis.key) add(`axis-${index}`, 'Choose an option type or remove this row.');
    else if (axisKeys.indexOf(axis.key) !== index) add(`axis-${index}`, 'Each option type can be used once.');
    else if (!axis.options.length) add(`axis-${index}-option`, 'Add at least one option or remove this row.');
  });
  if (product.variants.length > MAX_VARIANTS) add('axis-0-option', `Use fewer options. A product can have up to ${MAX_VARIANTS} variants.`);

  const skus = new Map();
  let promo = false;
  product.variants.forEach((variant, index) => {
    const prefix = `variant-${index}`;
    const sku = text(variant.sku);
    if (publish && !sku) add(`${prefix}-sku`, 'Enter a SKU.');
    if (sku && !SKU_PATTERN.test(sku)) add(`${prefix}-sku`, 'Use 3 to 40 capital letters, numbers and hyphens for the SKU.');
    else if (sku && skus.has(sku)) add(`${prefix}-sku`, `${sku} is used twice in this product.`);
    skus.set(sku, index);
    const price = parseAmount(variant.price);
    const promoPrice = parseAmount(variant.promoPrice);
    if (Number.isNaN(price)) add(`${prefix}-price`, 'Enter the price as a number, like 12990 or 12990.50.');
    else if (publish && !(price > 0)) add(`${prefix}-price`, 'Enter a regular price above zero.');
    if (Number.isNaN(promoPrice)) add(`${prefix}-promo`, 'Enter the promotional price as a number, or leave it empty.');
    else if (promoPrice !== null) {
      promo = true;
      if (promoPrice <= 0 || !(promoPrice < price)) add(`${prefix}-promo`, 'The promotional price must be above zero and below the regular price.');
    }
    if (!isWhole(Number(variant.reorderLevel)) || text(variant.reorderLevel) === '') add(`${prefix}-level`, 'Enter a whole number, 0 or more.');
  });
  if (publish && !product.variants.some(variant => variant.active)) add('variant-0-sku', 'Keep at least one variant on sale.');

  for (const [field, label] of [['promoFrom', 'start'], ['promoTo', 'end']]) {
    if (product[field] && !isCalendarDate(product[field])) add(field, `Enter a valid ${label} date.`);
  }
  if (!errors.promoFrom && !errors.promoTo && product.promoFrom && product.promoTo && product.promoTo < product.promoFrom) add('promoTo', 'Choose an end date on or after the start date.');
  if (!promo && (product.promoFrom || product.promoTo)) add('promoFrom', 'Enter a promotional price, or clear the dates.');

  if (product.warranty.type === 'period') {
    if (!isWhole(parseAmount(String(product.warranty.months)), 1) || Number(product.warranty.months) > 120) add('warrantyMonths', 'Enter the warranty length in months, from 1 to 120.');
    if (!product.warranty.provider) add('warrantyProvider', 'Choose who provides the warranty.');
  }
  product.images.forEach((image, index) => { if (publish && !text(image.alt)) add(`image-${index}-alt`, 'Describe this image for people who can’t see it.'); });
  return errors;
}

/** Form values -> the record the API stores (numbers as numbers, trimmed text). */
export function toProductPayload(product) {
  return {
    ...product,
    name: text(product.name),
    description: text(product.description),
    variants: product.variants.map(variant => ({ ...variant, sku: text(variant.sku), price: parseAmount(variant.price), promoPrice: parseAmount(variant.promoPrice), reorderLevel: Number(variant.reorderLevel) })),
    warranty: product.warranty.type === 'period' ? { ...product.warranty, months: Number(product.warranty.months), notes: text(product.warranty.notes) } : { type: product.warranty.type, months: '', provider: '', notes: '' },
  };
}
