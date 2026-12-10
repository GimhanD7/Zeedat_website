/*
 * Catalogue boundary for the shop, category and search pages:
 *   GET /products?category=…&sub=…&q=…&<canonical query>
 * With sample data the same answer comes from utils/catalogueFilters.js.
 * The server applies the same rules (backend/services/CatalogueService.php).
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { navCategories, findCategory } from '../config/navigation.js';
import { AVAILABILITY, PAGE_SIZE, getSpecFilters } from '../config/catalogue.js';
import { SAMPLE_BRANDS, sampleProducts } from '../mocks/products.js';
import { queryCatalogue, scopeProducts } from '../utils/catalogueFilters.js';
import { parseCatalogueQuery, sanitizeCatalogueState, serializeCatalogueQuery } from '../utils/catalogueQuery.js';
import { normalize } from '../utils/searchSuggestions.js';
import { simulate } from '../utils/simulate.js';
import { apiRequest } from './apiClient.js';
import { rememberProducts, toCardProduct } from './productService.js';

const SAMPLE_DELAY_MS = 280;

/** Sample catalogue: the answer as a pure function. */
export function resolveCatalogue({ category = null, sub = null, query = '' } = {}, products = sampleProducts) {
  const specFilters = getSpecFilters(category);
  const specKeys = specFilters.map(filter => filter.key);
  const state = sanitizeCatalogueState(parseCatalogueQuery(query, { specKeys }), {
    brands: SAMPLE_BRANDS.map(brand => brand.slug),
    availability: AVAILABILITY.map(item => item.value),
    specs: Object.fromEntries(specFilters.map(filter => [filter.key, filter.options.map(option => option.value)])),
  });
  const result = queryCatalogue(products, { category, sub, state, specFilters, brands: SAMPLE_BRANDS, pageSize: PAGE_SIZE });
  const normalized = { ...state, page: result.page };

  // Navigation counts: whole categories, and the current category's sub-categories (before filters).
  const categories = navCategories.map(item => ({ slug: item.slug, label: item.label, count: scopeProducts(products, { category: item.slug }).length }));
  const subcategories = category
    ? (findCategory(category)?.groups || []).flatMap(group => group.links)
      .map(link => ({ slug: link.slug, label: link.label, count: scopeProducts(products, { category, sub: link.slug }).length }))
      .filter(link => link.count > 0)
    : [];

  return {
    items: result.items.map(item => toCardProduct(item)),
    total: result.total,
    scopeTotal: result.scopeTotal,
    page: result.page,
    pageCount: result.pageCount,
    pageSize: PAGE_SIZE,
    start: result.start,
    end: result.end,
    facets: result.facets,
    categories,
    subcategories,
    state: normalized,
    /** The query this response answers, and its canonical form. */
    requestQuery: query,
    query: serializeCatalogueQuery(normalized, { specKeys }),
    specKeys,
    isSample: true,
  };
}

/** Resolves the catalogue response for { category, sub, query, search }. Rejects with AbortError when the signal aborts. */
export async function getCatalogue({ category = null, sub = null, query = '', search = '' }, { signal } = {}) {
  if (SAMPLE_MODE) {
    const words = normalize(search).split(' ').filter(Boolean);
    const found = words.length ? sampleProducts.filter(item => {
      const text = normalize([item.name, item.keywords, item.brand, item.category].join(' ')).split(' ');
      return words.every(word => text.some(part => part.startsWith(word)));
    }) : sampleProducts;
    return simulate(() => resolveCatalogue({ category, sub, query }, found), SAMPLE_DELAY_MS, signal);
  }
  const params = new URLSearchParams(query);
  for (const [name, value] of Object.entries({ category, sub, q: search })) if (value) params.set(name, value);
  const result = await apiRequest(`/products?${params}`, { signal });
  return { ...result, items: rememberProducts(result.items), requestQuery: query, query: serializeCatalogueQuery(result.state, { specKeys: result.specKeys }) };
}
