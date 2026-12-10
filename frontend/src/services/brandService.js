/*
 * Brand data boundary. The list comes with the site's content (GET /site,
 * store/siteStore.js); one brand's products come from GET /brands/:slug.
 * Sample data: the placeholder names in mocks/brands.js plus the sample
 * catalogue's "Brand A-H", which say nothing about what ZEEDAT stocks.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { navCategories } from '../config/navigation.js';
import { sampleBrands } from '../mocks/brands.js';
import { sampleProducts } from '../mocks/products.js';
import { siteContent } from '../store/siteStore.js';
import { brandHref } from '../utils/routes.js';
import { apiRequest } from './apiClient.js';
import { getProductsByIds, rememberProducts } from './productService.js';

/** Enough for the menus; the brand directory lists them all. */
export const MENU_BRANDS = 32;
const withHref = brand => ({ ...brand, href: brandHref(brand.slug) });
const sampleCount = slug => sampleProducts.filter(product => product.brand === slug).length;

/** Brands for menus and the homepage: those with listed products, or every brand while nothing is listed. */
export function getBrands({ limit } = {}) {
  const { brands } = siteContent();
  const stocked = SAMPLE_MODE ? sampleBrands : brands.filter(brand => brand.productCount > 0);
  const list = (stocked.length ? stocked : brands).map(withHref);
  return typeof limit === 'number' ? list.slice(0, limit) : list;
}

/** Every brand with its number of listed products, A to Z. */
export function getBrandDirectory() {
  return siteContent().brands
    .map(({ name, slug, productCount }) => withHref({ name, slug, productCount: SAMPLE_MODE ? sampleCount(slug) : productCount }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
}

/** [{ letter, brands }] for the directory; names starting with a digit go under '#'. */
export function groupBrands(brands) {
  const groups = new Map();
  for (const brand of brands) {
    const first = brand.name[0].toUpperCase();
    const letter = /[A-Z]/.test(first) ? first : '#';
    groups.set(letter, [...(groups.get(letter) || []), brand]);
  }
  return [...groups].map(([letter, list]) => ({ letter, brands: list }));
}

/** Sample catalogue: one brand with its categories and most popular products, or null. */
export function getBrand(slug, { limit = 8 } = {}) {
  const brand = getBrandDirectory().find(item => item.slug === slug);
  if (!brand) return null;
  const products = (SAMPLE_MODE ? sampleProducts : []).filter(item => item.brand === slug).sort((a, b) => b.popularity - a.popularity);
  return {
    ...brand,
    categories: navCategories.map(({ slug: category, label }) => ({ slug: category, label, count: products.filter(item => item.category === category).length })).filter(item => item.count),
    products: getProductsByIds(products.slice(0, limit).map(item => item.id)),
  };
}

/** One brand from whichever source is in use; null when it isn't listed. */
export async function loadBrand(slug) {
  if (SAMPLE_MODE) return getBrand(slug);
  try {
    const brand = await apiRequest(`/brands/${encodeURIComponent(slug)}`);
    return { ...withHref(brand), products: rememberProducts(brand.products) };
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}
