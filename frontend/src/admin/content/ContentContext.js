import { createContext, useContext, useEffect, useState } from 'react';
import { getCatalogueOptions, lookupProducts } from '../../services/adminService.js';

/**
 * Lists the content fields choose from: categories and brands, the homepage's
 * sections (for links to a section) and a cache of product names.
 */
const ContentContext = createContext(null);
export const ContentProvider = ContentContext.Provider;
export const useContentOptions = () => useContext(ContentContext);

export function useContentOptionsSource(sections = []) {
  const [options, setOptions] = useState({ categories: [], brands: [] });
  const [products, setProducts] = useState({});
  useEffect(() => { getCatalogueOptions().then(setOptions, () => {}); }, []);
  return { ...options, sections, products, remember: list => setProducts(current => ({ ...current, ...Object.fromEntries(list.map(item => [item.id, item])) })) };
}

/** Product summaries for ids: { id, name, sku, image } or { id, missing: true }, null while loading. */
export function useProductSummaries(ids) {
  const { products, remember } = useContentOptions();
  const unknown = ids.filter(id => !products[id]).join(',');
  useEffect(() => {
    if (!unknown) return undefined;
    const controller = new AbortController();
    const wanted = unknown.split(',');
    lookupProducts(wanted, controller.signal).then(found => remember(wanted.map(id => found.find(item => item.id === id) || { id, missing: true })), () => {});
    return () => controller.abort();
  }, [unknown]); // eslint-disable-line react-hooks/exhaustive-deps
  return ids.map(id => products[id] || null);
}
