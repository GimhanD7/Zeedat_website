/*
 * Cart actions shared by the mini cart, the cart page and checkout.
 * Each one updates the store and tells the shopper what happened.
 */
import { toast } from '../../store/toastStore.js';
import { useCartStore } from '../../store/cartStore.js';

const lineName = line => (line.product ? (line.label ? `${line.product.name} (${line.label})` : line.product.name) : 'Item');

/** Removes a line and offers Undo, which puts it back in the same place. */
export function removeCartLine(line) {
  const { items, removeItem } = useCartStore.getState();
  const index = items.findIndex(item => item.key === line.key);
  if (index === -1) return;
  const stored = items[index];
  removeItem(line.key);
  toast.info('Removed from cart', {
    message: lineName(line),
    action: { label: 'Undo', onClick: () => useCartStore.getState().restoreItem(stored, index) },
  });
}

/** Switches a line's option; explains when the merged quantity would pass the limit. */
export function changeCartLineVariant(line, variantId) {
  const result = useCartStore.getState().changeVariant(line.key, variantId);
  if (result === false) {
    toast.info('Option not changed', { message: `You already have this option in your cart, and together they would pass ${line.limit} items. Lower a quantity first.` });
  }
  return result;
}
