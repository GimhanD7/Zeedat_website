import { findCategory, findSubcategory } from '../config/navigation.js';
import { sampleBrands } from '../mocks/brands.js';
import { brandsHref, categoryHref, homeHref } from './routes.js';

const accountTitles = { 'sign-in': 'Sign in', register: 'Create account', orders: 'My orders', repairs: 'Repair requests', settings: 'Account settings' };

/** Builds heading, breadcrumbs and links for a route whose page is not built yet; null if the route is invalid. */
export function describeRoute(route) {
  const home = { label: 'Home', href: homeHref() };
  switch (route.type) {
    case 'category': {
      const category = findCategory(route.category);
      if (!category) return null;
      if (!route.sub) return { eyebrow: 'Department', title: category.label, crumbs: [home, { label: category.label }], category };
      const sub = findSubcategory(route.category, route.sub);
      if (!sub) return null;
      return { eyebrow: `${category.label} · ${sub.group}`, title: sub.label, crumbs: [home, { label: category.label, href: categoryHref(category.slug) }, { label: sub.label }] };
    }
    case 'brands': return { eyebrow: 'Shop by brand', title: 'Brands', crumbs: [home, { label: 'Brands' }] };
    case 'brand': {
      const brand = sampleBrands.find(item => item.slug === route.slug);
      if (!brand) return null;
      return { eyebrow: 'Brand', title: brand.name, crumbs: [home, { label: 'Brands', href: brandsHref() }, { label: brand.name }] };
    }
    case 'search': return { eyebrow: 'Search', title: route.query ? `Results for “${route.query}”` : 'Search', crumbs: [home, { label: 'Search' }] };
    case 'cart': return { eyebrow: 'Shopping', title: 'Your cart', crumbs: [home, { label: 'Cart' }] };
    case 'wishlist': return { eyebrow: 'Saved for later', title: 'Wishlist', crumbs: [home, { label: 'Wishlist' }] };
    case 'repairs': return { eyebrow: 'Services', title: 'Repair services', crumbs: [home, { label: 'Repair services' }] };
    case 'account': {
      if (route.section && !accountTitles[route.section]) return null;
      const title = accountTitles[route.section] || 'Your account';
      return { eyebrow: 'Account', title, crumbs: [home, { label: title }] };
    }
    default: return null;
  }
}
