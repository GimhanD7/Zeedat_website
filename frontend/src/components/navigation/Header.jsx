import { Menu, Search } from 'lucide-react';
import { Drawer } from '../ui/index.js';
import { useNavigationStore } from '../../store/navigationStore.js';
import useHashChange from '../../hooks/useHashChange.js';
import useScrolled from '../../hooks/useScrolled.js';
import Logo from './Logo.jsx';
import SearchBar from './SearchBar.jsx';
import MegaMenu from './MegaMenu.jsx';
import AccountMenu from './AccountMenu.jsx';
import MobileMenu from './MobileMenu.jsx';
import { CartLink, WishlistLink } from './HeaderActions.jsx';

/**
 * Sticky site header. Desktop (>= 1024px): logo, search, account, wishlist,
 * cart, then the department mega menu. Tablet: menu button + inline search.
 * Phone (< 768px): menu, logo, search button and cart; the bottom bar adds
 * the remaining shortcuts.
 */
export default function Header() {
  const { mobileMenuOpen, searchOpen, openMobileMenu, openSearch, closeAll } = useNavigationStore();
  const scrolled = useScrolled();
  useHashChange(closeAll);

  return (
    <header className="zd-header zd-tone-dark" data-scrolled={scrolled || undefined}>
      <div className="zd-container zd-header__bar">
        <button type="button" className="zd-header__action zd-header__menu" aria-haspopup="dialog" aria-expanded={mobileMenuOpen} onClick={openMobileMenu}>
          <Menu size={24} aria-hidden="true" /><span className="zd-visually-hidden">Open menu</span>
        </button>
        <Logo className="zd-header__logo" />
        <div className="zd-header__search"><SearchBar /></div>
        <div className="zd-header__actions">
          <button type="button" className="zd-header__action zd-header__search-toggle" aria-haspopup="dialog" aria-expanded={searchOpen} onClick={openSearch}>
            <Search size={22} aria-hidden="true" /><span className="zd-visually-hidden">Search</span>
          </button>
          <div className="zd-header__account"><AccountMenu /></div>
          <WishlistLink className="zd-header__action zd-header__wishlist" />
          <CartLink />
        </div>
      </div>
      <div className="zd-header__nav"><MegaMenu /></div>

      <MobileMenu open={mobileMenuOpen} onClose={closeAll} onOpenSearch={openSearch} />
      <Drawer open={searchOpen} onClose={closeAll} side="full" title="Search" closeLabel="Close search" className="zd-search-drawer">
        <SearchBar variant="inline" autoFocus onNavigate={closeAll} />
      </Drawer>
    </header>
  );
}
