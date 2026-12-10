import { useState } from 'react';
import { ArrowRight, ChevronDown, CircleHelp, Heart, Search, ShoppingBag, Wrench } from 'lucide-react';
import { Drawer } from '../ui/index.js';
import { accountLinks, navCategories } from '../../config/navigation.js';
import { MENU_BRANDS, getBrands } from '../../services/brandService.js';
import { accountHref, brandsHref, cartHref, categoryHref, hrefFor, infoHref, wishlistHref } from '../../utils/routes.js';
import { categoryIcons } from './icons.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSiteStore } from '../../store/siteStore.js';

function Disclosure({ id, label, icon: Icon, expanded, onToggle, children }) {
  return (
    <li className="zd-mobile-menu__item">
      <button type="button" className="zd-mobile-menu__toggle" aria-expanded={expanded} aria-controls={id} onClick={onToggle}>
        {Icon && <Icon size={20} aria-hidden="true" />}<span>{label}</span><ChevronDown className="zd-mobile-menu__chevron" size={18} aria-hidden="true" />
      </button>
      <div id={id} className="zd-mobile-menu__panel" hidden={!expanded}>{children}</div>
    </li>
  );
}

/**
 * Off-canvas navigation for phones and tablets (< 1024px). Departments expand
 * in place (disclosure buttons) so the full taxonomy stays reachable by
 * keyboard and screen reader. Following any link closes the drawer.
 */
export default function MobileMenu({ open, onClose, onOpenSearch }) {
  const [expanded, setExpanded] = useState(null);
  const toggle = id => setExpanded(current => (current === id ? null : id));
  const user = useAuthStore(state => state.user);
  const { navigation: { showBrands, links }, brands, isSample } = useSiteStore();

  return (
    <Drawer open={open} onClose={onClose} side="left" title="Menu" closeLabel="Close menu" className="zd-mobile-menu">
      <div onClick={event => { if (event.target.closest('a')) onClose(); }}>
        <button type="button" className="zd-mobile-menu__search" onClick={onOpenSearch}>
          <Search size={18} aria-hidden="true" /> Search products, categories and brands
        </button>

        <nav aria-label="Departments">
          <ul className="zd-mobile-menu__list">
            {navCategories.map(category => (
              <Disclosure key={category.slug} id={`mobile-${category.slug}`} label={category.label} icon={categoryIcons[category.icon]}
                expanded={expanded === category.slug} onToggle={() => toggle(category.slug)}>
                <a className="zd-mobile-menu__all" href={categoryHref(category.slug)}>Shop all {category.label.toLowerCase()} <ArrowRight size={16} aria-hidden="true" /></a>
                {category.groups.map(group => (
                  <div key={group.title} className="zd-mobile-menu__group">
                    <p className="zd-mobile-menu__group-title">{group.title}</p>
                    <ul>{group.links.map(link => <li key={link.slug}><a href={categoryHref(category.slug, link.slug)}>{link.label}</a></li>)}</ul>
                  </div>
                ))}
              </Disclosure>
            ))}
            {showBrands && brands.length > 0 && <Disclosure id="mobile-brands" label="Brands" expanded={expanded === 'brands'} onToggle={() => toggle('brands')}>
              <a className="zd-mobile-menu__all" href={brandsHref()}>View all brands <ArrowRight size={16} aria-hidden="true" /></a>
              <ul className="zd-mobile-menu__brands">{getBrands({ limit: MENU_BRANDS }).map(brand => <li key={brand.slug}><a href={brand.href}>{brand.name}</a></li>)}</ul>
              {isSample && <p className="zd-caption">Sample list. Brands will be confirmed with the catalogue.</p>}
            </Disclosure>}
          </ul>
        </nav>

        <ul className="zd-mobile-menu__shortcuts">
          {links.map(item => <li key={item.label}><a href={hrefFor(item.link)}>{item.link.route === 'repairs' ? <Wrench size={20} aria-hidden="true" /> : <ArrowRight size={20} aria-hidden="true" />} {item.label}</a></li>)}
          <li><a href={wishlistHref()}><Heart size={20} aria-hidden="true" /> Wishlist</a></li>
          <li><a href={cartHref()}><ShoppingBag size={20} aria-hidden="true" /> Cart</a></li>
          <li><a href={infoHref('support')}><CircleHelp size={20} aria-hidden="true" /> Customer support</a></li>
        </ul>

        <section className="zd-mobile-menu__account" aria-labelledby="mobile-account-title">
          <h3 id="mobile-account-title" className="zd-mobile-menu__group-title">Your account</h3>
          {user ? (
            <div className="zd-mobile-menu__account-actions">
              <p className="zd-mobile-menu__signed-in">Signed in as <strong>{user.firstName}</strong></p>
              <a className="zd-button zd-button--block" href={accountHref()}>My account</a>
            </div>
          ) : (
            <div className="zd-mobile-menu__account-actions">
              <a className="zd-button zd-button--block" href={accountHref('sign-in')}>Sign in</a>
              <a className="zd-button zd-button--outline zd-button--block" href={accountHref('register')}>Create account</a>
            </div>
          )}
          <ul>{accountLinks.map(link => <li key={link.label}><a href={hrefFor(link)}>{link.label}</a></li>)}</ul>
        </section>
      </div>
    </Drawer>
  );
}
