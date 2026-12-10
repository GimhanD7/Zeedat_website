/*
 * Search suggestions boundary: GET /search?q=. With sample data,
 * utils/searchSuggestions.js ranks the sample catalogue instead. The results
 * page (#/search) uses services/catalogueService.js.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { navCategories } from '../config/navigation.js';
import { sampleBrands } from '../mocks/brands.js';
import { sampleProducts } from '../mocks/products.js';
import { buildSuggestions } from '../utils/searchSuggestions.js';
import { simulate } from '../utils/simulate.js';
import { categoryHref, brandHref, productHref } from '../utils/routes.js';
import { apiRequest } from './apiClient.js';
import { toCardProduct } from './productService.js';

const SAMPLE_DELAY_MS = 120;

const sampleIndex = () => ({
  categories: navCategories.flatMap(category => [
    { id: `c-${category.slug}`, label: category.label, context: 'Category', href: categoryHref(category.slug) },
    ...category.groups.flatMap(group => group.links.map(link => ({
      id: `c-${category.slug}-${link.slug}`, label: link.label, context: category.label, keywords: group.title, href: categoryHref(category.slug, link.slug),
    }))),
  ]),
  brands: sampleBrands.map(brand => ({ ...brand, href: brandHref(brand.slug) })),
  products: sampleProducts.map(item => {
    const card = toCardProduct(item);
    return { id: card.id, name: card.name, image: card.image, href: card.href, categoryLabel: card.category, keywords: [item.keywords, card.category, card.brand].filter(Boolean).join(' ') };
  }),
});

/** Resolves { products, categories, brands } for a query. Rejects with AbortError if aborted. */
export async function getSearchSuggestions(query, { signal } = {}) {
  if (SAMPLE_MODE) return simulate(() => buildSuggestions(sampleIndex(), query), SAMPLE_DELAY_MS, signal);
  const found = await apiRequest(`/search?q=${encodeURIComponent(query)}`, { signal });
  return {
    products: found.products.map(item => ({ ...item, href: productHref(item.slug) })),
    categories: found.categories.map(item => ({ id: `c-${item.slug}-${item.sub || ''}`, label: item.label, context: item.context, href: categoryHref(item.slug, item.sub || undefined) })),
    brands: found.brands.map(item => ({ ...item, href: brandHref(item.slug) })),
  };
}
