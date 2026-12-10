/*
 * Hash-route helpers for the storefront. Every link in navigation is built here
 * so the later move to React Router path URLs is a single-file change.
 */
import { readProductRoute, productHref } from './productRoute.js';

const enc = encodeURIComponent;

export const homeHref = () => '#/';
const withQuery = (path, query) => (query ? `${path}?${query}` : path);
/** All products. `query` is a canonical catalogue query string (see utils/catalogueQuery.js). */
export const shopHref = query => withQuery('#/shop', query);
export const categoryHref = (category, sub, query) => withQuery(sub ? `#/shop/${enc(category)}/${enc(sub)}` : `#/shop/${enc(category)}`, query);
export const brandsHref = () => '#/brands';
export const brandHref = slug => `#/brands/${enc(slug)}`;
/** Search results. `filters` is a canonical catalogue query string. */
export const searchHref = (query, filters) => `#/search?q=${enc(String(query).trim())}${filters ? `&${filters}` : ''}`;
export const cartHref = () => '#/cart';
export const checkoutHref = () => '#/checkout';
export const orderConfirmationHref = reference => `#/checkout/confirmation/${enc(reference)}`;
export const wishlistHref = () => '#/wishlist';
export const compareHref = () => '#/compare';
export const repairsHref = () => '#/repairs';
/** ZEEDAT Care service page, e.g. careServiceHref('laptops'). */
export const careServiceHref = slug => `#/repairs/${enc(slug)}`;
/** Booking form; `device` and `service` preselect answers. */
export const repairBookingHref = ({ device, service } = {}) => {
  const query = new URLSearchParams({ ...(device && { device }), ...(service && { service }) }).toString();
  return withQuery('#/repairs/book', query);
};
export const repairTrackingHref = reference => withQuery('#/repairs/track', reference && `reference=${enc(reference)}`);
export const repairRequestedHref = reference => `#/repairs/requested/${enc(reference)}`;
export const accountHref = section => (section ? `#/account/${enc(section)}` : '#/account');
/** Sign-in page; `next` (an internal path such as '/checkout') is where to go afterwards. */
export const signInHref = next => (next ? `#/account/sign-in?next=${enc(next)}` : '#/account/sign-in');
export const orderHref = reference => `#/account/orders/${enc(reference)}`;
export const resetPasswordHref = token => `#/account/reset-password?token=${enc(token)}`;

/**
 * Validates a post-sign-in destination: only internal router paths (no
 * protocol, no '//' host, no backslashes), so a crafted link can't send
 * shoppers to another site. Falls back to the account overview.
 */
export function safeNextPath(next, fallback = '/account') {
  const value = typeof next === 'string' ? next.trim() : '';
  const unsafe = !value.startsWith('/') || value.startsWith('//') || /\\/.test(value)
    || /[\u0000-\u001f]/.test(value) || /^\/account\/(sign-in|register)/.test(value);
  return unsafe ? fallback : value;
}

/** Company, support and policy pages. `topic` preselects the contact form's subject. */
export const infoHref = (slug, { topic } = {}) => withQuery(`#/info/${enc(slug)}`, topic && `topic=${enc(topic)}`);
/** Admin page by its path parts, e.g. adminHref('orders', reference). Never linked from the storefront. */
export const adminHref = (...parts) => ['#/admin', ...parts.filter(Boolean).map(enc)].join('/');
/** In-page anchor on the homepage (e.g. 'care'); read as the home route. */
export const anchorHref = id => `#${enc(id)}`;
export { productHref };

/**
 * Resolves config/CMS link objects such as { route: 'account', section: 'orders' },
 * { route: 'category', slug: 'gaming', sub: 'controllers' } or { route: 'info', slug: 'faq' }.
 */
export function hrefFor({ route, section, slug, sub, query, id, topic } = {}) {
  switch (route) {
    case 'home': return homeHref();
    case 'shop': return shopHref();
    case 'category': return categoryHref(slug, sub);
    case 'search': return searchHref(query || '');
    case 'info': return infoHref(slug, { topic });
    case 'anchor': return anchorHref(id);
    case 'product': return productHref(slug);
    case 'brands': return brandsHref();
    case 'brand': return brandHref(slug);
    case 'cart': return cartHref();
    case 'checkout': return checkoutHref();
    case 'wishlist': return wishlistHref();
    case 'compare': return compareHref();
    case 'repairs':
      if (section === 'book') return repairBookingHref();
      if (section === 'track') return repairTrackingHref();
      return slug ? careServiceHref(slug) : repairsHref();
    case 'account': return accountHref(section);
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
    case 'shop': return second ? { type: 'category', category: second, sub: third || null, query: queryString } : { type: 'shop', query: queryString };
    case 'brands': return third ? { type: 'not-found' } : second ? { type: 'brand', slug: second } : { type: 'brands' };
    case 'search': {
      const params = new URLSearchParams(queryString);
      const query = (params.get('q') || '').trim();
      params.delete('q');
      // Commas stay readable, as in the catalogue's canonical query.
      const filters = params.toString().replaceAll('%2C', ',');
      return second ? { type: 'not-found' } : { type: 'search', query, ...(filters && { filters }) };
    }
    case 'account':
      if (second === 'orders' && third) return { type: 'account', section: 'orders', reference: third };
      return third ? { type: 'not-found' } : { type: 'account', section: second || null };
    case 'info': return second && !third ? { type: 'info', slug: second } : { type: 'not-found' };
    case 'checkout':
      if (!second) return { type: 'checkout' };
      if (second === 'confirmation' && third) return { type: 'order-confirmation', reference: third };
      if (second === 'return' && !third) return { type: 'order-confirmation', reference: new URLSearchParams(queryString).get('reference') };
      return { type: 'not-found' };
    case 'repairs':
      if (!second) return { type: 'repairs' };
      if (second === 'requested') return third ? { type: 'repairs', section: 'requested', reference: third } : { type: 'not-found' };
      if (third) return { type: 'not-found' };
      return ['book', 'track'].includes(second) ? { type: 'repairs', section: second } : { type: 'repairs', section: 'service', service: second };
    case 'cart': case 'wishlist': case 'compare': return second ? { type: 'not-found' } : { type: first };
    default: return { type: 'not-found' };
  }
}
