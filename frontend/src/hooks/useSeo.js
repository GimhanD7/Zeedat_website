import { useEffect } from 'react';
import { useSiteStore } from '../store/siteStore.js';

/** Title and description of a page: its entry in the CMS document "Search engines", else the page's own title. */
export function seoFor(seo, page, title) {
  const entry = seo.pages[page] || {};
  const own = entry.title || title;
  return { title: page === 'home' ? own || seo.suffix : `${own} | ${seo.suffix}`, description: entry.description || seo.description };
}

/** Sets the document title and meta description while a page is open. `page` is a key of the document's pages, if it has one. */
export default function useSeo(page, title) {
  const seo = useSiteStore(state => state.seo);
  useEffect(() => {
    const next = seoFor(seo, page, title);
    document.title = next.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', next.description);
    return () => {
      document.title = seoFor(seo, 'home').title;
      document.querySelector('meta[name="description"]')?.setAttribute('content', seo.description);
    };
  }, [seo, page, title]);
}
