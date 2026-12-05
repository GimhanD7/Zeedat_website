import { create } from 'zustand';

/*
 * Minimal cart state so the header can show an item count. Adding, removing,
 * persistence and totals belong to the Cart module. Starts empty: no items are invented.
 */
export const useCartStore = create(() => ({ items: [] }));

export const selectCartCount = state => state.items.reduce((total, item) => total + (Number(item.quantity) || 0), 0);
