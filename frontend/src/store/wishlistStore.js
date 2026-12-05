import { create } from 'zustand';

/* Minimal wishlist state for the header count; behaviour arrives with the product modules. */
export const useWishlistStore = create(() => ({ productIds: [] }));

export const selectWishlistCount = state => state.productIds.length;
