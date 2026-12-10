import { Heart, ShoppingBag } from 'lucide-react';
import { selectCartCount, useCartStore } from '../../store/cartStore.js';
import { selectWishlistCount, useWishlistStore } from '../../store/wishlistStore.js';
import { wishlistHref } from '../../utils/routes.js';

function CountBadge({ count }) {
  if (!count) return null;
  return <span className="zd-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>;
}

const itemsLabel = (name, count) => (count ? `${name}, ${count} item${count === 1 ? '' : 's'}` : `${name}, empty`);

export function WishlistLink({ className = 'zd-header__action' }) {
  const count = useWishlistStore(selectWishlistCount);
  return (
    <a className={className} href={wishlistHref()} aria-label={itemsLabel('Wishlist', count)}>
      <Heart size={22} aria-hidden="true" /><CountBadge count={count} />
    </a>
  );
}

export function CartLink({ className = 'zd-header__action' }) {
  const count = useCartStore(selectCartCount);
  const open = useCartStore(state => state.openDrawer);
  const expanded = useCartStore(state => state.drawerOpen);
  return (
    <button type="button" className={className} onClick={open} aria-haspopup="dialog" aria-expanded={expanded} aria-label={itemsLabel('Cart', count)}>
      <ShoppingBag size={22} aria-hidden="true" /><CountBadge count={count} />
    </button>
  );
}

export { CountBadge, itemsLabel };
