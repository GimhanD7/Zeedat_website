/*
 * Product detail URLs: #/products/:productSlug, optionally ?variant=<variant id>
 * so a chosen colour or storage option has a shareable link. React Router
 * matches the same path (see App.jsx).
 */
export const PRODUCT_ROUTE_PATH = '/products/:productSlug';

export function productHref(slug, { variant } = {}) {
  const path = `#/products/${encodeURIComponent(slug)}`;
  return variant ? `${path}?variant=${encodeURIComponent(variant)}` : path;
}

export function readProductRoute(hash) {
  if (!hash.startsWith('#/')) return { type: 'home' };
  const [path, queryString = ''] = hash.split('?');
  const match = /^#\/products\/([^/]+)$/.exec(path);
  if (!match) return { type: 'not-found' };
  try {
    const variant = new URLSearchParams(queryString).get('variant');
    return { type: 'product', slug: decodeURIComponent(match[1]), variant: variant || null };
  } catch {
    return { type: 'not-found' };
  }
}
