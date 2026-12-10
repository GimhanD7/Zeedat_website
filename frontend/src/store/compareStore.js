import { create } from 'zustand';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { cleanItems, productIdsOf } from '../utils/savedList.js';
import { MAX_COMPARE, compareGroupOf } from '../config/compare.js';

/*
 * Product comparison selection, saved on this device (localStorage) so a
 * guest's choice survives a refresh or a new tab.
 *
 * Stored shape (version 2):
 *   { version: 2, group, items: [{ productId, variantId, addedAt }], updatedAt }
 * A comparison holds up to MAX_COMPARE products from ONE compatible group
 * (config/compare.js), so the specification rows line up. `productIds` is
 * derived from `items` for components. Version 1 (sessionStorage, Module 04)
 * is migrated once on load.
 */
const KEY = 'zeedat.compare.v2';
const LEGACY_KEY = 'zeedat.compare.v1';
export const COMPARE_STORAGE_VERSION = 2;
export { MAX_COMPARE };

const empty = () => ({ group: null, items: [], productIds: [], updatedAt: null });

function withItems(group, items, updatedAt = Date.now()) {
  return items.length ? { group, items, productIds: productIdsOf(items), updatedAt } : { ...empty(), updatedAt };
}

/** Normalises a stored or remote selection. */
export function cleanCompareState(value) {
  if (!value || typeof value !== 'object') return empty();
  const group = typeof value.group === 'string' ? value.group : typeof value.category === 'string' ? compareGroupOf(value.category) : null;
  const items = cleanItems(value.items ?? value.productIds, { max: MAX_COMPARE });
  if (!group || !items.length) return empty();
  return withItems(group, items, Number.isFinite(value.updatedAt) ? value.updatedAt : null);
}

function loadInitial() {
  const stored = loadJSON(KEY, null);
  if (stored) return cleanCompareState(stored);
  return cleanCompareState(loadJSON(LEGACY_KEY, null, 'session'));
}

export const useCompareStore = create((set, get) => ({
  ...loadInitial(),
  /**
   * Adds a product ({ id, categorySlug }). Returns 'added' | 'exists' | 'full' | 'other-category'.
   * Nothing changes unless the result is 'added'.
   */
  add(product) {
    const { group, items } = get();
    const productGroup = compareGroupOf(product.categorySlug);
    if (items.some(item => item.productId === product.id)) return 'exists';
    if (group && group !== productGroup) return 'other-category';
    if (items.length >= MAX_COMPARE) return 'full';
    set(withItems(productGroup, [...items, { productId: product.id, variantId: null, addedAt: Date.now() }]));
    return 'added';
  },
  remove(productId) {
    const { group, items } = get();
    set(withItems(group, items.filter(item => item.productId !== productId)));
  },
  /**
   * Swaps one compared product for another in the same column.
   * Returns 'replaced' | 'missing' (old id not compared) | 'exists' | 'other-category'.
   */
  replace(oldProductId, product) {
    const { group, items } = get();
    const index = items.findIndex(item => item.productId === oldProductId);
    if (index === -1) return 'missing';
    if (items.some(item => item.productId === product.id)) return 'exists';
    if (compareGroupOf(product.categorySlug) !== group) return 'other-category';
    const next = items.slice();
    next[index] = { productId: product.id, variantId: null, addedAt: Date.now() };
    set(withItems(group, next));
    return 'replaced';
  },
  /**
   * Puts a removed item back in its old column (Undo). `group` is the group it
   * was removed from; nothing happens if the selection has since moved to
   * another group, is full, or already holds the product.
   */
  restore(item, index, group) {
    const state = get();
    if (!item || state.items.some(entry => entry.productId === item.productId) || state.items.length >= MAX_COMPARE) return false;
    if (state.group && state.group !== group) return false;
    const next = state.items.slice();
    next.splice(Math.min(Math.max(index, 0), next.length), 0, item);
    set(withItems(group, next));
    return true;
  },
  /** Starts a new comparison with just this product. */
  replaceWith(product) {
    set(withItems(compareGroupOf(product.categorySlug), [{ productId: product.id, variantId: null, addedAt: Date.now() }]));
  },
  clear() {
    set(withItems(null, []));
  },
  /** Replaces the whole selection. */
  hydrate(value) {
    set(cleanCompareState(value));
  },
}));

/** The persisted / syncable form of the selection. */
export const compareSnapshot = state => ({ version: COMPARE_STORAGE_VERSION, group: state.group, items: state.items, updatedAt: state.updatedAt });

useCompareStore.subscribe(state => saveJSON(KEY, compareSnapshot(state)));

export const selectCompareCount = state => state.items.length;
