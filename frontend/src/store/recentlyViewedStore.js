import { create } from 'zustand';
import { RECENTLY_VIEWED_MAX } from '../config/productDetail.js';
import { loadJSON, saveJSON } from '../utils/persist.js';

/*
 * Recently viewed products on this device: product ids, most recent first.
 * Product data is never stored, so names and prices are always current.
 */
const KEY = 'zeedat.recently-viewed.v1';
const clean = value => (Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string'))].slice(0, RECENTLY_VIEWED_MAX) : []);

export const useRecentlyViewedStore = create(set => ({
  productIds: clean(loadJSON(KEY, [])),
  /** Moves the product to the front, keeping at most RECENTLY_VIEWED_MAX ids. */
  record(productId) {
    if (typeof productId !== 'string' || !productId) return;
    set(state => ({ productIds: [productId, ...state.productIds.filter(id => id !== productId)].slice(0, RECENTLY_VIEWED_MAX) }));
  },
  clear() {
    set({ productIds: [] });
  },
}));

useRecentlyViewedStore.subscribe(state => saveJSON(KEY, state.productIds));
