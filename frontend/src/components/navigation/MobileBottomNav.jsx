import { House, LayoutGrid, Search, UserRound, Heart } from 'lucide-react';
import { useNavigationStore } from '../../store/navigationStore.js';
import { selectWishlistCount, useWishlistStore } from '../../store/wishlistStore.js';
import { accountHref, homeHref, wishlistHref } from '../../utils/routes.js';
import { CountBadge, itemsLabel } from './HeaderActions.jsx';

/** Thumb-reachable shortcuts for phones (< 768px). `current` is the active route type. */
export default function MobileBottomNav({ current }) {
  const { mobileMenuOpen, searchOpen, openMobileMenu, openSearch } = useNavigationStore();
  const wishlistCount = useWishlistStore(selectWishlistCount);
  const page = key => (current === key ? 'page' : undefined);

  return (
    <nav className="zd-bottom-nav" aria-label="Quick navigation">
      <ul>
        <li><a href={homeHref()} aria-current={page('home')}><House size={22} aria-hidden="true" /><span>Home</span></a></li>
        <li><button type="button" aria-haspopup="dialog" aria-expanded={mobileMenuOpen} onClick={openMobileMenu}><LayoutGrid size={22} aria-hidden="true" /><span>Shop</span></button></li>
        <li><button type="button" aria-haspopup="dialog" aria-expanded={searchOpen} onClick={openSearch}><Search size={22} aria-hidden="true" /><span>Search</span></button></li>
        <li><a href={wishlistHref()} aria-current={page('wishlist')} aria-label={itemsLabel('Wishlist', wishlistCount)}><span className="zd-bottom-nav__icon"><Heart size={22} aria-hidden="true" /><CountBadge count={wishlistCount} /></span><span aria-hidden="true">Wishlist</span></a></li>
        <li><a href={accountHref()} aria-current={page('account')}><UserRound size={22} aria-hidden="true" /><span>Account</span></a></li>
      </ul>
    </nav>
  );
}
