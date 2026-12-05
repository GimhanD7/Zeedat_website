/*
 * Search suggestions boundary. Today it reads the sample index in mocks/; the
 * catalogue module will replace the body with an API request (same signature).
 */
import { navCategories } from '../config/navigation.js';
import { sampleBrands } from '../mocks/brands.js';
import { sampleSearchProducts } from '../mocks/searchIndex.js';
import { buildSuggestions } from '../utils/searchSuggestions.js';
import { categoryHref, brandHref, productHref } from '../utils/routes.js';

export const SEARCH_USES_SAMPLE_DATA = true;
const MOCK_LATENCY_MS = 120;

const categoryEntries = navCategories.flatMap(category => [
  { id: `c-${category.slug}`, label: category.label, context: 'Department', href: categoryHref(category.slug) },
  ...category.groups.flatMap(group => group.links.map(link => ({
    id: `c-${category.slug}-${link.slug}`, label: link.label, context: category.label, keywords: group.title, href: categoryHref(category.slug, link.slug),
  }))),
]);

const categoryLabels = Object.fromEntries(navCategories.map(category => [category.slug, category.label]));

const index = {
  categories: categoryEntries,
  brands: sampleBrands.map(brand => ({ ...brand, href: brandHref(brand.slug) })),
  products: sampleSearchProducts.map(item => ({
    ...item, categoryLabel: categoryLabels[item.category], keywords: `${item.keywords} ${categoryLabels[item.category]}`,
    // Sample items have no detail pages; they link to their sub-category until the catalogue exists.
    href: item.detailId ? productHref(item.detailId) : categoryHref(item.category, item.subcategory),
  })),
};

/** Resolves { products, categories, brands } for a query. Rejects with AbortError if aborted. */
export function getSearchSuggestions(query, { signal } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Aborted', 'AbortError'));
    const timer = setTimeout(() => resolve(buildSuggestions(index, query)), MOCK_LATENCY_MS);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
  });
}
