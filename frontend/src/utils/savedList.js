/*
 * Saved product lists (wishlist, comparison) share one item shape so a guest's
 * selections can later be merged into a customer account:
 *
 *   { productId: string, variantId: string | null, addedAt: number (ms) }
 *
 * Lists never hold prices or stock; those always come from the catalogue.
 * Pure functions only, so the stores and tests share them.
 */

const isId = value => typeof value === 'string' && value.length > 0 && value.length <= 120;
const isTime = value => Number.isFinite(value) && value >= 0;

/** Normalises one item; returns null when it has no usable product id. */
export function cleanItem(value, fallbackTime = 0) {
  if (isId(value)) return { productId: value, variantId: null, addedAt: fallbackTime }; // v1 lists stored bare ids
  if (!value || !isId(value.productId)) return null;
  return {
    productId: value.productId,
    variantId: isId(value.variantId) ? value.variantId : null,
    addedAt: isTime(value.addedAt) ? value.addedAt : fallbackTime,
  };
}

/** Cleans a list: drops invalid entries and repeated products (first one wins), then applies `max`. */
export function cleanItems(value, { max = Infinity, fallbackTime = 0 } = {}) {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  const items = [];
  for (const entry of value) {
    const item = cleanItem(entry, fallbackTime);
    if (!item || seen.has(item.productId)) continue;
    seen.add(item.productId);
    items.push(item);
  }
  return items.slice(0, max);
}

export const productIdsOf = items => items.map(item => item.productId);
