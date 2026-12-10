/*
 * Variant selection. A product offers axes (colour, storage ...) and a list of
 * variants, each a combination of one option per axis with its own SKU, price
 * and availability. Pure functions only, shared by the product page and quick view.
 */
import { isPurchasableAvailability } from '../config/catalogue.js';

const axesOf = product => product?.variantAxes || [];
const variantsOf = product => product?.variants || [];

/** The variant matching every axis in `selection`, or null. */
export function findVariant(product, selection = {}) {
  const axes = axesOf(product);
  return variantsOf(product).find(variant => axes.every(axis => variant.options[axis.key] === selection[axis.key])) || null;
}

export function findVariantById(product, id) {
  return variantsOf(product).find(variant => variant.id === id) || null;
}

/** The default variant: the first one that can be ordered, else the first. */
export function defaultVariant(product) {
  const variants = variantsOf(product);
  return variants.find(isVariantPurchasable) || variants[0] || null;
}

export const selectionOf = variant => ({ ...(variant?.options || {}) });

export function isVariantPurchasable(variant) {
  return Boolean(variant) && typeof variant.price === 'number' && isPurchasableAvailability(variant.availability);
}

/**
 * Picks an option on one axis. Keeps the other choices when that combination
 * exists; otherwise switches to the closest existing variant (the one sharing
 * the most other choices), so the selection always names a real variant.
 */
export function selectOption(product, selection, axisKey, value) {
  const wanted = { ...selection, [axisKey]: value };
  if (findVariant(product, wanted)) return wanted;
  const axes = axesOf(product);
  const candidates = variantsOf(product).filter(variant => variant.options[axisKey] === value);
  if (!candidates.length) return selection;
  const score = variant => axes.filter(axis => variant.options[axis.key] === selection[axis.key]).length;
  const best = candidates.reduce((top, variant) => (score(variant) > score(top) ? variant : top));
  return selectionOf(best);
}

/**
 * State of each option given the current selection:
 * { value, label, selected, exists (as part of the current combination),
 *   availability (of the variant it would select) }.
 */
export function axisOptionStates(product, selection, axis) {
  return axis.options.map(option => {
    const exact = findVariant(product, { ...selection, [axis.key]: option.value });
    const target = exact || findVariant(product, selectOption(product, selection, axis.key, option.value));
    return {
      ...option,
      selected: selection[axis.key] === option.value,
      exists: Boolean(exact),
      availability: target?.availability || null,
    };
  });
}

/** Human-readable name of a variant's options, e.g. 'Graphite · 256 GB'. Null for single-variant products. */
export function variantLabel(product, variant) {
  if (!variant || !axesOf(product).length) return null;
  return axesOf(product)
    .map(axis => axis.options.find(option => option.value === variant.options[axis.key])?.label)
    .filter(Boolean)
    .join(' · ');
}

export const hasChoices = product => variantsOf(product).length > 1;
