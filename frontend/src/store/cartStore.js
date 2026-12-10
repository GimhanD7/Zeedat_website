import { create } from 'zustand';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { cartKey, resolveCartLine, MAX_LINE_QUANTITY } from '../services/cartService.js';

export { MAX_LINE_QUANTITY };

/*
 * Shopping cart (Zustand), saved on this device.
 *
 * Stored (localStorage 'zeedat.cart.v2'): lines { key, productId, variantId,
 * option, quantity }. Prices, stock and totals are NEVER stored: every view
 * re-prices lines through services/cartService.js, and the server re-prices
 * again at checkout. v1 lines (Module 04/05) are migrated on load.
 *
 * Session-only (not persisted): the discount code, the delivery/pickup
 * choice and whether the mini cart is open.
 */
const KEY = 'zeedat.cart.v2';
const LEGACY_KEY = 'zeedat.cart.v1';

/** Cleans stored lines: drops invalid ones, merges duplicates, caps quantities, never keeps prices. */
export function cleanCart(value) {
  const result = new Map();
  for (const line of Array.isArray(value) ? value : []) {
    if (!line || typeof line.productId !== 'string' || !line.productId || !Number.isInteger(line.quantity) || line.quantity < 1) continue;
    let variantId = typeof line.variantId === 'string' ? line.variantId : null;
    const option = typeof line.option === 'string' ? line.option : null;
    if (!variantId && !option) variantId = resolveCartLine(line).variant?.id || null;
    // A legacy line with an option label but no variant id stays separate so the shopper can fix or remove it.
    const key = cartKey(line.productId, variantId) + (!variantId && option ? `::${option}` : '');
    result.set(key, {
      key, productId: line.productId, variantId, option,
      quantity: Math.min(MAX_LINE_QUANTITY, (result.get(key)?.quantity || 0) + line.quantity),
    });
  }
  return [...result.values()];
}

export const useCartStore = create((set, get) => ({
  items: cleanCart(loadJSON(KEY, null) ?? loadJSON(LEGACY_KEY, [])),
  drawerOpen: false,
  coupon: '',
  delivery: 'delivery',

  openDrawer: () => set({ drawerOpen: true }),
  closeDrawer: () => set({ drawerOpen: false }),
  setCoupon: coupon => set({ coupon }),
  setDelivery: delivery => set({ delivery }),

  /**
   * Adds an orderable variant. Returns { added, quantity, capped }; nothing is
   * added when the variant can't be ordered or the line is already at its limit.
   */
  addItem(productId, { quantity = 1, variantId = null } = {}) {
    if (typeof productId !== 'string' || !productId) throw new TypeError('addItem needs a product id.');
    const resolved = resolveCartLine({ productId, variantId, quantity: 1 });
    if (!resolved.eligible || !Number.isFinite(quantity) || quantity < 1) return { added: 0, quantity: 0, capped: false };
    const id = resolved.variant.id;
    const key = cartKey(productId, id);
    const existing = get().items.find(line => line.key === key);
    const current = existing?.quantity || 0;
    const next = Math.min(current + Math.floor(quantity), resolved.limit);
    if (next <= current) return { added: 0, quantity: current, capped: true };
    const line = { key, productId, variantId: id, option: resolved.label, quantity: next };
    set({ items: existing ? get().items.map(item => (item.key === key ? line : item)) : [...get().items, line] });
    return { added: next - current, quantity: next, capped: current + quantity > resolved.limit };
  },

  removeItem: key => set({ items: get().items.filter(item => item.key !== key) }),

  /** Puts a removed line back at its old position (Undo). */
  restoreItem(line, index = Infinity) {
    if (!line || get().items.some(item => item.key === line.key)) return;
    const items = get().items.slice();
    items.splice(Math.min(Math.max(index, 0), items.length), 0, line);
    set({ items: cleanCart(items) });
  },

  updateQuantity(key, quantity) {
    const line = get().items.find(item => item.key === key);
    if (!line || !Number.isInteger(quantity) || quantity < 1) return;
    const resolved = resolveCartLine(line);
    if (!resolved.eligible) return;
    set({ items: get().items.map(item => (item.key === key ? { ...item, quantity: Math.min(quantity, resolved.limit) } : item)) });
  },

  /**
   * Switches a line to another variant, merging with an existing line for it.
   * Returns false (and changes nothing) when the variant can't be ordered or
   * the merged quantity would pass the limit.
   */
  changeVariant(key, variantId) {
    const line = get().items.find(item => item.key === key);
    if (!line || line.variantId === variantId) return undefined;
    const target = resolveCartLine({ ...line, variantId });
    const targetKey = cartKey(line.productId, variantId);
    const existing = get().items.find(item => item.key === targetKey && item.key !== key);
    if (!target.eligible || line.quantity + (existing?.quantity || 0) > target.limit) return false;
    const merged = { key: targetKey, productId: line.productId, variantId, option: target.label, quantity: line.quantity + (existing?.quantity || 0) };
    set({ items: get().items.filter(item => item.key !== targetKey).map(item => (item.key === key ? merged : item)) });
    return true;
  },

  /** Replaces the lines with the account's copy (services/accountSync.js). */
  hydrate: items => set({ items: cleanCart(items) }),

  clear: () => set({ items: [], coupon: '', delivery: 'delivery' }),
}));

useCartStore.subscribe(state => saveJSON(KEY, state.items));

export const selectCartCount = state => state.items.reduce((sum, item) => sum + item.quantity, 0);
