/*
 * Shared product actions for catalogue cards, quick view, the product page,
 * comparison and the wishlist.
 * Each action updates its store and tells the shopper what happened with a toast.
 */
import { useCallback } from 'react';
import { toast } from '../../store/toastStore.js';
import { useCartStore, MAX_LINE_QUANTITY } from '../../store/cartStore.js';
import { useWishlistStore } from '../../store/wishlistStore.js';
import { MAX_COMPARE, useCompareStore } from '../../store/compareStore.js';
import { isVariantPurchasable, variantLabel } from '../../utils/variants.js';

/** Toast action: opens the mini cart drawer (it links on to the cart page and checkout). */
const goToCart = () => useCartStore.getState().openDrawer();

/**
 * Adds a product to the cart. Pass the chosen `variant` (products with several
 * variants must have one chosen); single-variant products use their only variant.
 * `silent` skips the success toast (Buy now goes straight to the cart).
 * Returns true when at least one item was added.
 */
export function addProductToCart(product, { variant = null, quantity = 1, silent = false } = {}) {
  const chosen = variant || (product.variants?.length === 1 ? product.variants[0] : null);
  const orderable = chosen ? isVariantPurchasable(chosen) : product.purchasable && !(product.variants?.length > 1);
  if (!orderable) {
    toast.error('This product can’t be added right now', { message: `${product.name} is not available to order in this option.` });
    return false;
  }
  const option = chosen ? variantLabel(product, chosen) : null;
  const result = useCartStore.getState().addItem(product.id, { option, quantity, variantId: chosen?.id || null });
  if (result.added === 0) {
    toast.info('Cart limit reached', { message: `You can add up to ${MAX_LINE_QUANTITY} of each item.` });
    return false;
  }
  const name = option ? `${product.name} (${option})` : product.name;
  if (result.capped) {
    toast.info(`Added ${result.added} to cart`, { message: `${name}. You can add up to ${MAX_LINE_QUANTITY} of each item.`, action: { label: 'View cart', onClick: goToCart } });
  } else if (!silent) {
    toast.success('Added to cart', {
      message: result.added > 1 ? `${result.added} × ${name}` : name,
      action: { label: 'View cart', onClick: goToCart },
    });
  }
  return true;
}

/** Saves or unsaves a product. Pass `variant` to remember the option chosen on the product page. */
export function toggleWishlist(product, { variant = null } = {}) {
  const saved = useWishlistStore.getState().toggle(product.id, { variantId: variant?.id || null });
  toast.info(saved ? 'Saved to wishlist' : 'Removed from wishlist', { message: product.name });
  return saved;
}

/** Removes a wishlist item and offers Undo, which puts it back in the same place. */
export function removeFromWishlist(product) {
  const store = useWishlistStore.getState();
  const index = store.items.findIndex(item => item.productId === product.id);
  if (index === -1) return;
  const item = store.items[index];
  store.remove(product.id);
  toast.info('Removed from wishlist', {
    message: product.name,
    action: { label: 'Undo', onClick: () => useWishlistStore.getState().restore(item, index) },
  });
}

/**
 * Adds the chosen variant to the cart, then removes the item from the wishlist.
 * Returns true when it moved.
 */
export function moveWishlistItemToCart(product, variant) {
  if (!addProductToCart(product, { variant, silent: true })) return false;
  useWishlistStore.getState().remove(product.id);
  const option = variant ? variantLabel(product, variant) : null;
  toast.success('Moved to cart', { message: option ? `${product.name} (${option})` : product.name, action: { label: 'View cart', onClick: goToCart } });
  return true;
}

export function toggleCompare(product) {
  const store = useCompareStore.getState();
  if (store.productIds.includes(product.id)) {
    store.remove(product.id);
    return false;
  }
  const result = store.add(product);
  if (result === 'full') {
    toast.info(`Compare up to ${MAX_COMPARE} products`, { message: 'Remove one from the comparison to add another.' });
  } else if (result === 'other-category') {
    toast.info('Compare one category at a time', {
      message: `Your comparison already holds products from another category.`,
      action: { label: `Start a new comparison`, onClick: () => useCompareStore.getState().replaceWith(product) },
    });
  }
  return result === 'added';
}

export function useWishlisted(productId) {
  return useWishlistStore(useCallback(state => state.productIds.includes(productId), [productId]));
}

export function useCompared(productId) {
  return useCompareStore(useCallback(state => state.productIds.includes(productId), [productId]));
}
