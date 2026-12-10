/*
 * Start-up data: published content, categories, brands and checkout choices in
 * one request (GET /site). loadSite() runs before the first render (main.jsx)
 * and again when someone leaves the admin or returns to a tab left open.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { applyCategories } from '../config/navigation.js';
import { useSiteStore } from '../store/siteStore.js';
import { apiRequest } from './apiClient.js';

const RETRY_MS = [3_000, 10_000, 30_000, 60_000];
const STALE_MS = 10 * 60_000;
let loadedAt = 0;
let pending = null;

/** Resolves true when the site's content is loaded. Never rejects: the defaults stay in place. */
export function loadSite() {
  if (SAMPLE_MODE) return Promise.resolve(true);
  pending ||= apiRequest('/site').then(site => {
    applyCategories(site.categories);
    useSiteStore.getState().hydrate(site);
    loadedAt = Date.now();
    return true;
  }, () => false).finally(() => { pending = null; });
  return pending;
}

/** After a failed start: tries again with growing pauses until it works. */
export function keepTryingSite(attempt = 0) {
  setTimeout(async () => { if (!await loadSite()) keepTryingSite(attempt + 1); }, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
}

/** Refreshes content, prices settings and menus when a visitor comes back to a tab that was open for a while. */
export function refreshSiteOnReturn() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && loadedAt && Date.now() - loadedAt > STALE_MS) loadSite();
  });
}
