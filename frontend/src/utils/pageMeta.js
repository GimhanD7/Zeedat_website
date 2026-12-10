import { findCategory, findSubcategory } from '../config/navigation.js';
import { findInfoPage } from '../config/footer.js';
import { siteContent } from '../store/siteStore.js';
import { brandsHref, categoryHref, homeHref, shopHref } from './routes.js';

const accountTitles = {
  'sign-in': 'Sign in', register: 'Create account', 'forgot-password': 'Reset your password', 'reset-password': 'Choose a new password',
  orders: 'My orders', repairs: 'Repair requests', wishlist: 'Wishlist', addresses: 'Addresses', profile: 'Profile', security: 'Security', settings: 'Account settings',
};

/** Builds heading, breadcrumbs and links for a route whose page is not built yet; null if the route is invalid. */
export function describeRoute(route) {
  const home = { label: 'Home', href: homeHref() };
  switch (route.type) {
    case 'shop': return { eyebrow: 'Shop', title: 'All products', crumbs: [home, { label: 'Shop' }] };
    case 'category': {
      const category = findCategory(route.category);
      if (!category) return null;
      const shop = { label: 'Shop', href: shopHref() };
      if (!route.sub) return { eyebrow: 'Category', title: category.label, crumbs: [home, shop, { label: category.label }], category };
      const sub = findSubcategory(route.category, route.sub);
      if (!sub) return null;
      return { eyebrow: `${category.label} · ${sub.group}`, title: sub.label, crumbs: [home, shop, { label: category.label, href: categoryHref(category.slug) }, { label: sub.label }], category, sub };
    }
    case 'brands': return { eyebrow: 'Shop by brand', title: 'Brand directory', crumbs: [home, { label: 'Brands' }] };
    case 'brand': {
      const brand = siteContent().brands.find(item => item.slug === route.slug);
      if (!brand) return null;
      return { eyebrow: 'Brand', title: brand.name, crumbs: [home, { label: 'Brands', href: brandsHref() }, { label: brand.name }] };
    }
    case 'search': return { eyebrow: 'Search', title: route.query ? `Results for “${route.query}”` : 'Search the store', crumbs: [home, { label: 'Search' }] };
    case 'cart': return { eyebrow: 'Shopping', title: 'Your cart', crumbs: [home, { label: 'Cart' }] };
    case 'wishlist': return { eyebrow: 'Saved for later', title: 'Wishlist', crumbs: [home, { label: 'Wishlist' }] };
    case 'compare': return { eyebrow: 'Side by side', title: 'Compare products', crumbs: [home, { label: 'Compare' }] };
    // The care pages have their own titles (pages/care/); this keeps the route describable.
    case 'repairs': return { eyebrow: 'Services', title: 'Repair services', crumbs: [home, { label: 'Repair services' }] };
    case 'account': {
      if (route.section && !accountTitles[route.section]) return null;
      const title = accountTitles[route.section] || 'Your account';
      return { eyebrow: 'Account', title, crumbs: [home, { label: title }] };
    }
    case 'info': {
      const info = findInfoPage(route.slug);
      if (!info) return null;
      return { eyebrow: info.group, title: info.title, crumbs: [home, { label: info.title }] };
    }
    default: return null;
  }
}
