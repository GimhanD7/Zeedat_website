/*
 * Hash-route helpers for the storefront. Every link in navigation is built here
 * so the later move to React Router path URLs is a single-file change.
 */
import { readProductRoute, productHref } from './productRoute.js';

const enc = encodeURIComponent;

export const homeHref = () => '#/';
export const categoryHref = (category, sub) => (sub ? `#/shop/${enc(category)}/${enc(sub)}` : `#/shop/${enc(category)}`);
export const brandsHref = () => '#/brands';
export const brandHref = slug => `#/brands/${enc(slug)}`;
export const searchHref = query => `#/search?q=${enc(String(query).trim())}`;
export const cartHref = () => '#/cart';
export const wishlistHref = () => '#/wishlist';
export const repairsHref = () => '#/repairs';
export const accountHref = section => (section ? `#/account/${enc(section)}` : '#/account');
export const adminHref = section => (section ? `#/admin/${enc(section)}` : '#/admin');
export { productHref };

/** Resolves config link objects such as { route: 'account', section: 'orders' }. */
export function hrefFor({ route, section, slug } = {}) {
  switch (route) {
    case 'home': return homeHref();
    case 'brands': return brandsHref();
    case 'brand': return brandHref(slug);
    case 'cart': return cartHref();
    case 'wishlist': return wishlistHref();
    case 'repairs': return repairsHref();
    case 'account': return accountHref(section);
    case 'admin': return adminHref(section);
    default: throw new Error(`Unknown route: ${route}`);
  }
}

function decode(part) {
  try { return decodeURIComponent(part); } catch { return null; }
}

/** Parses window.location.hash into a typed route. Unknown shapes become not-found. */
export function readRoute(hash = '') {
  if (!hash.startsWith('#/') || hash === '#/') return { type: 'home' };
  const [path, queryString = ''] = hash.slice(2).split('?');
  const parts = path.split('/').map(decode);
  if (parts.some(part => part === null || part === '')) return { type: 'not-found' };
  const [first, second, third, ...rest] = parts;
  if (rest.length) return { type: 'not-found' };

  switch (first) {
    case 'products': return readProductRoute(hash);
    case 'shop': return second && !rest.length ? { type: 'category', category: second, sub: third || null } : { type: 'not-found' };
    case 'brands': return third ? { type: 'not-found' } : second ? { type: 'brand', slug: second } : { type: 'brands' };
    case 'search': return second ? { type: 'not-found' } : { type: 'search', query: (new URLSearchParams(queryString).get('q') || '').trim() };
    case 'account': return third ? { type: 'not-found' } : { type: 'account', section: second || null };
    case 'admin': return third ? { type: 'not-found' } : { type: 'admin', section: second || null };
    case 'cart': case 'wishlist': case 'repairs': return second ? { type: 'not-found' } : { type: first };
    default: return { type: 'not-found' };
  }
}
