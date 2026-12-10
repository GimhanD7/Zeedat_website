/*
 * Map links and embeds for store locations. Nothing is requested from a map
 * provider until the visitor presses "Show map" (components/company/StoreMap.jsx).
 *
 * VITE_MAP_PROVIDER: 'openstreetmap' (no key) or 'google' (needs
 * VITE_GOOGLE_MAPS_KEY, a browser key restricted by referrer and to the Maps
 * Embed API). Without a provider the page still offers a directions link.
 */
const env = typeof import.meta !== 'undefined' ? import.meta.env : undefined;

export const MAP_PROVIDERS = { openstreetmap: 'OpenStreetMap', google: 'Google Maps' };

export function readMapConfig(source = {}) {
  const provider = String(source.VITE_MAP_PROVIDER ?? '').trim().toLowerCase();
  const key = String(source.VITE_GOOGLE_MAPS_KEY ?? '').trim();
  if (!(provider in MAP_PROVIDERS) || (provider === 'google' && !key)) return { provider: null, key: null };
  return { provider, key: provider === 'google' ? key : null };
}

export const MAP_CONFIG = readMapConfig(env);

/** { lat, lng } as numbers inside valid ranges, or null. */
export function validLocation(location) {
  const { lat, lng } = location || {};
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function mapEmbedUrl(location, { provider, key } = MAP_CONFIG) {
  const point = validLocation(location);
  if (!point || !provider) return null;
  const { lat, lng } = point;
  if (provider === 'google') return `https://www.google.com/maps/embed/v1/place?${new URLSearchParams({ key, q: `${lat},${lng}` })}`;
  const d = 0.005; // roughly 500 m around the store
  const box = [lng - d, lat - d, lng + d, lat + d].map(value => value.toFixed(6)).join(',');
  return `https://www.openstreetmap.org/export/embed.html?${new URLSearchParams({ bbox: box, layer: 'mapnik', marker: `${lat},${lng}` })}`;
}

export function directionsHref(location, { provider } = MAP_CONFIG) {
  const point = validLocation(location);
  if (!point) return null;
  const target = `${point.lat},${point.lng}`;
  return provider === 'openstreetmap'
    ? `https://www.openstreetmap.org/directions?${new URLSearchParams({ to: target })}`
    : `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: target })}`;
}
