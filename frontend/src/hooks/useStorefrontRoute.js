import { useEffect, useReducer, useRef } from 'react';
import { useLocation } from 'react-router';
import { readRoute } from '../utils/routes.js';

const pathOf = hash => hash.split('?')[0];

/**
 * Current route, parsed from window.location.hash by readRoute().
 * Re-renders on React Router navigation (useLocation) and on plain hash
 * changes (links, homepage anchors, the catalogue's canonical-URL replace).
 *
 * On a new page path (#/...) it scrolls to the top and focuses the page
 * heading. When only the query changes (catalogue filters, a product's
 * ?variant=) the page keeps its scroll position and manages focus itself.
 */
export default function useStorefrontRoute() {
  useLocation();
  const [, refresh] = useReducer(count => count + 1, 0);
  useEffect(() => {
    window.addEventListener('hashchange', refresh);
    return () => window.removeEventListener('hashchange', refresh);
  }, []);
  const hash = window.location.hash;

  const previous = useRef(null);
  useEffect(() => {
    const queryOnly = previous.current !== null && hash.startsWith('#/') && pathOf(previous.current) === pathOf(hash);
    previous.current = hash;
    if (queryOnly) return undefined;
    const frame = requestAnimationFrame(() => {
      if (hash.startsWith('#/')) {
        window.scrollTo({ top: 0, behavior: 'instant' });
        const heading = document.getElementById('product-title') || document.getElementById('page-title');
        if (hash !== '#/') heading?.focus({ preventScroll: true });
      } else if (hash.length > 1) {
        const target = document.getElementById(hash.slice(1));
        target?.scrollIntoView({ block: 'start' });
        if (hash === '#search-products') target?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);

  return readRoute(hash);
}
