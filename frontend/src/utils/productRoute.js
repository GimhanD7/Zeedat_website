export function productHref(id) {
  return `#/products/${encodeURIComponent(id)}`;
}

export function readProductRoute(hash) {
  if (!hash.startsWith('#/')) return { type: 'home' };
  const match = /^#\/products\/([^/]+)$/.exec(hash);
  if (!match) return { type: 'not-found' };
  try {
    return { type: 'product', id: decodeURIComponent(match[1]) };
  } catch {
    return { type: 'not-found' };
  }
}
