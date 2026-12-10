import { create } from 'zustand';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { cleanItems, productIdsOf } from '../utils/savedList.js';

/*
 * Wishlist saved on this device (localStorage).
 *
 * Stored shape (version 2):
 *   { version: 2, items: [{ productId, variantId, addedAt }], updatedAt }
 * `variantId` remembers the option (colour, storage ...) chosen when the item
 * was saved; null means "no option chosen yet". `productIds` is derived for
 * components. Version 1 (a bare id array) is migrated once on load. Keeping
 * it in a customer account is the job of services/accountSync.js.
 */
const KEY = 'zeedat.wishlist.v2';
const LEGACY_KEY = 'zeedat.wishlist.v1';
export const WISHLIST_STORAGE_VERSION = 2;
/** Keeps local storage bounded; the oldest items drop first. */
export const MAX_WISHLIST = 100;

const withItems = (items, updatedAt = Date.now()) => ({ items, productIds: productIdsOf(items), updatedAt });

/** Normalises a stored or remote wishlist (v2 object or v1 id array). */
export function cleanWishlistState(value) {
  const source = Array.isArray(value) ? value : value?.items;
  const items = cleanItems(source).slice(-MAX_WISHLIST);
  return withItems(items, Number.isFinite(value?.updatedAt) ? value.updatedAt : null);
}

function loadInitial() {
  const stored = loadJSON(KEY, null);
  return cleanWishlistState(stored ?? loadJSON(LEGACY_KEY, []));
}

const newItem = (productId, variantId) => ({ productId, variantId: variantId || null, addedAt: Date.now() });

export const useWishlistStore = create((set, get) => ({
  ...loadInitial(),
  /** Adds or removes a product. Returns true when the product is now saved. */
  toggle(productId, { variantId = null } = {}) {
    const saved = get().productIds.includes(productId);
    if (saved) get().remove(productId);
    else get().add(productId, { variantId });
    return !saved;
  },
  /** Saves a product (or updates the chosen variant if it is already saved). */
  add(productId, { variantId = null } = {}) {
    const { items } = get();
    if (items.some(item => item.productId === productId)) {
      if (variantId) get().setVariant(productId, variantId);
      return;
    }
    set(withItems([...items, newItem(productId, variantId)].slice(-MAX_WISHLIST)));
  },
  remove(productId) {
    set(withItems(get().items.filter(item => item.productId !== productId)));
  },
  /** Puts a removed item back where it was (Undo). */
  restore(item, index = Infinity) {
    const { items } = get();
    if (!item || items.some(entry => entry.productId === item.productId)) return;
    const next = items.slice();
    next.splice(Math.min(Math.max(index, 0), next.length), 0, item);
    set(withItems(cleanItems(next).slice(-MAX_WISHLIST)));
  },
  setVariant(productId, variantId) {
    set(withItems(get().items.map(item => (item.productId === productId ? { ...item, variantId: variantId || null } : item))));
  },
  clear() {
    set(withItems([]));
  },
  /** Replaces the whole list (account sync). */
  hydrate(value) {
    set(cleanWishlistState(value));
  },
}));

/** The persisted / syncable form of the wishlist. */
export const wishlistSnapshot = state => ({ version: WISHLIST_STORAGE_VERSION, items: state.items, updatedAt: state.updatedAt });

useWishlistStore.subscribe(state => saveJSON(KEY, wishlistSnapshot(state)));

export const selectWishlistCount = state => state.items.length;
export const selectIsWishlisted = productId => state => state.productIds.includes(productId);
