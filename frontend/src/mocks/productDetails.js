/*
 * SAMPLE PRODUCT DETAILS for UI development (Module 05). Derives variants,
 * gallery entries and a factual description from each sample catalogue
 * record. Nothing here describes a real product:
 *
 * - Variant prices are SAMPLE values: an upgrade tier costs a fixed sample
 *   percentage more than the base price; colour does not change the price.
 * - Variant availability is a deterministic SAMPLE pattern so in-stock,
 *   low-stock and out-of-stock variants can all be tested.
 * - Sample promotions (a higher compare-at price) exist on a few products that
 *   the homepage does not feature; they are not real offers.
 * - `details` (processor, camera ...) and `warranty` stay null: those values
 *   must come from verified data and the page shows "To be confirmed".
 * - Gallery entries without a `src` are labelled placeholders.
 *
 * Shape (API-ready, see docs/product-details.md):
 *   variantAxes: [{ key, label, options: [{ value, label }] }]
 *   variants:    [{ id, sku, options: { [axisKey]: value }, specs: {}, price, compareAt, currency, availability }]
 *   gallery:     [{ id, src | null, alt, label }]
 *   description: string, highlights: string[], details: {}, warranty: null
 * The product's own price / compareAt / availability describe its default
 * (first) variant, which is always the cheapest; availability is the best of
 * all variants, so catalogue filters and cards stay consistent.
 */
import { getSpecFilters, specValueLabel } from '../config/catalogue.js';
import { VARIANT_AXES, variantAxisLabel } from '../config/productDetail.js';
import { slugify } from '../utils/slug.js';

const STORAGE_TIERS = ['64-gb', '128-gb', '256-gb', '512-gb', '1-tb'];
const DESKTOP_SYSTEMS = ['desktop-pcs', 'all-in-one-pcs', 'gaming-desktops', 'mini-pcs', 'workstations'];

/** Concrete capacities for drives (the catalogue facet only has ranges). */
const CAPACITY_VARIANTS = {
  's-009': ['1 TB', '2 TB'],
  's-010': ['1 TB', '2 TB'],
  's-080': ['512 GB', '1 TB'],
  's-082': ['128 GB', '256 GB'],
  's-083': ['256 GB', '512 GB'],
};
const CAPACITY_FACET = { '128 GB': 'up-to-128-gb', '256 GB': '256-gb', '512 GB': '512-gb', '1 TB': '1-tb', '2 TB': '2-tb-and-above' };
const LENGTH_VARIANTS = { 's-014': ['1 m', '2 m'], 's-057': ['1 m', '2 m'] };

/** SAMPLE promotions: compare-at = price raised by this share. Not on homepage products. */
const SAMPLE_PROMOTIONS = { 's-040': 0.1, 's-045': 0.08, 's-074': 0.15, 's-010': 0.12 };

const UPGRADE_STEP = { storage: 0.15, configuration: 0.12, capacity: 0.6, length: 0.3 };

/** Rounds a sample amount to a retail-looking figure ending in 90 (or 990 above 10,000). */
export function roundSample(amount) {
  return amount >= 10000 ? Math.ceil(amount / 1000) * 1000 - 10 : Math.ceil(amount / 100) * 100 - 10;
}

const next = (list, value) => list[list.indexOf(value) + 1] || null;

/** Axis definitions for one base record: [{ key, options: [{ value, label, specs, tier }] }]. */
function axesFor(item) {
  const axes = [];
  const colourOption = item.options?.find(option => option.name === 'Colour');
  if (colourOption) axes.push({ key: 'colour', options: colourOption.values.map(label => ({ value: slugify(label), label, specs: {}, tier: 0 })) });

  const { storage, ram } = item.specs;
  if (item.category === 'smartphones' && storage && next(STORAGE_TIERS, storage)) {
    axes.push({ key: 'storage', options: [storage, next(STORAGE_TIERS, storage)].map((value, tier) => ({
      value, label: specValueLabel(item.category, 'storage', value), specs: { storage: value }, tier,
    })) });
  }
  const isSystem = item.category === 'laptops' || (item.category === 'desktop-computers' && DESKTOP_SYSTEMS.includes(item.subcategory));
  if (isSystem && ram && storage && next(STORAGE_TIERS, storage)) {
    const ramLabel = specValueLabel(item.category, 'ram', ram);
    axes.push({ key: 'configuration', options: [storage, next(STORAGE_TIERS, storage)].map((value, tier) => ({
      value: `${ram}-${value}`, label: `${ramLabel} RAM · ${specValueLabel(item.category, 'storage', value)}`, specs: { ram, storage: value }, tier,
    })) });
  }
  if (CAPACITY_VARIANTS[item.id]) {
    axes.push({ key: 'capacity', options: CAPACITY_VARIANTS[item.id].map((label, tier) => ({ value: slugify(label), label, specs: { capacity: CAPACITY_FACET[label] }, tier })) });
  }
  if (LENGTH_VARIANTS[item.id]) {
    axes.push({ key: 'length', options: LENGTH_VARIANTS[item.id].map((label, tier) => ({ value: slugify(label), label, specs: {}, tier })) });
  }
  const order = VARIANT_AXES.map(axis => axis.key);
  return axes.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

/** Every combination of axis options, first option first (the default variant). */
function combinations(axes) {
  return axes.reduce((combos, axis) => combos.flatMap(combo => axis.options.map(option => [...combo, { axis: axis.key, ...option }])), [[]]);
}

function variantAvailability(item, index, count) {
  if (item.availability === 'out-of-stock') return 'out-of-stock';
  if (index === 0) return item.availability;
  const number = Number(item.id.slice(2));
  let value = count >= 3 && index === count - 1 ? 'out-of-stock' : (number + index) % 4 === 0 ? 'low-stock' : 'in-stock';
  if (item.availability === 'low-stock' && value === 'in-stock') value = 'low-stock';
  return value;
}

function variantPrice(item, combo) {
  let price = item.price;
  for (const part of combo) if (part.tier > 0) price = roundSample(price * (1 + UPGRADE_STEP[part.axis] * part.tier));
  return price;
}

/** Factual summary built only from the record: name, brand and the options on offer. */
function describe(item, brandName, axes) {
  const sentences = [`${item.name} from ${brandName}.`];
  for (const axis of axes) {
    const labels = axis.options.map(option => option.label);
    const list = labels.length > 1 ? `${labels.slice(0, -1).join(', ')} or ${labels.at(-1)}` : labels[0];
    sentences.push(`${variantAxisLabel(axis.key)} options: ${list}.`);
  }
  return sentences.join(' ');
}

function gallery(item) {
  if (!item.image) return [{ id: 'main', src: null, alt: '', label: 'Product image to come' }];
  return [
    { id: 'main', src: item.image, alt: item.alt, label: 'Front view' },
    { id: 'side', src: null, alt: '', label: 'Side view image to come' },
    { id: 'detail', src: null, alt: '', label: 'Detail image to come' },
  ];
}

/** Adds the sample detail fields to one base catalogue record. */
export function withSampleDetails(item, brandName) {
  const axes = axesFor(item);
  const combos = combinations(axes);
  const promotion = SAMPLE_PROMOTIONS[item.id];
  const variants = combos.map((combo, index) => {
    const price = item.price === null ? null : variantPrice(item, combo);
    return {
      id: [item.id, ...combo.map(part => part.value)].join('-'),
      sku: [item.sku, ...combo.map(part => part.value.replace(/-/g, '').toUpperCase())].join('-'),
      options: Object.fromEntries(combo.map(part => [part.axis, part.value])),
      specs: Object.assign({}, ...combo.map(part => part.specs)),
      price,
      compareAt: promotion && price !== null ? roundSample(price * (1 + promotion)) : null,
      currency: item.currency,
      availability: variantAvailability(item, index, combos.length),
    };
  });
  const highlights = getSpecFilters(item.category)
    .map(filter => specValueLabel(item.category, filter.key, item.specs[filter.key], { withSuffix: true }))
    .filter(Boolean);

  const { options, ...rest } = item;
  return {
    ...rest,
    price: variants[0].price,
    compareAt: variants[0].compareAt,
    variantAxes: axes.map(axis => ({ key: axis.key, label: variantAxisLabel(axis.key), options: axis.options.map(({ value, label }) => ({ value, label })) })),
    variants,
    gallery: gallery(item),
    description: describe(item, brandName, axes),
    highlights,
    details: {},
    warranty: null,
  };
}
