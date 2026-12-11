import { useEffect, useState } from 'react';
import { readRoute } from '../utils/routes.js';

function resolveInitialHash() {
  if (window.location.hash) return window.location.hash;
  // Support direct path entry to /admin (rewritten to index.html by Apache .htaccess).
  const path = window.location.pathname.replace(/\/+$/, '');
  if (path === '/admin' || path.startsWith('/admin/')) {
    const targetHash = `#${path}`;
    window.history.replaceState(null, '', `/${targetHash}`);
    return targetHash;
  }
  return '';
}

/** Current hash route. On page routes (#/...) it scrolls to top and focuses the page heading. */
export default function useStorefrontRoute() {
  const [hash, setHash] = useState(resolveInitialHash);
  useEffect(() => {
    const update = () => setHash(window.location.hash);
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  useEffect(() => {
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
