/*
 * Product data boundary. Components get products here and never know whether
 * they come from the API or the sample catalogue (config/dataSource.js).
 *   GET /products/:slug              -> getProductDetail (with related products and accessories)
 *   GET /products/lookup?ids=        -> ensureProducts
 *   GET /products/comparable?group=  -> loadComparableProducts
 * Records are kept in store/productStore.js.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { findCategory, findSubcategory } from '../config/navigation.js';
import { isPurchasableAvailability } from '../config/catalogue.js';
import { ACCESSORY_SOURCES, RAIL_LIMIT } from '../config/productDetail.js';
import { categoriesInGroup } from '../config/compare.js';
import { sampleProducts } from '../mocks/products.js';
import { useProductStore } from '../store/productStore.js';
import { siteContent } from '../store/siteStore.js';
import { simulate } from '../utils/simulate.js';
import { categoryHref, productHref } from '../utils/routes.js';
import { hasChoices } from '../utils/variants.js';
import { apiRequest } from './apiClient.js';

const SAMPLE_DELAY_MS = 220;
const samples = SAMPLE_MODE ? sampleProducts : [];
const recordOf = id => useProductStore.getState().records[id];
const brandName = slug => siteContent().brands.find(brand => brand.slug === slug)?.name || null;

/**
 * Card shape used by <ProductCard> and the catalogue:
 * - `brand` / `category` are display names; `brandSlug` / `categorySlug` keep the ids.
 * - `detailHref` links the product page; `href` is the same link (kept for cards
 *   and search, which fall back to the sub-category page for records without a slug).
 * - `purchasable`: known price and an availability that can be ordered.
 * - `quickAdd`: purchasable with a single variant (no colour, storage ... to choose).
 */
export function toCardProduct(item, extra = {}) {
  const detailHref = item.slug ? productHref(item.slug) : null;
  const purchasable = typeof item.price === 'number' && isPurchasableAvailability(item.availability);
  return {
    ...item,
    brand: brandName(item.brand),
    brandSlug: item.brand || null,
    category: findCategory(item.category)?.label || item.category,
    categorySlug: item.category,
    departmentSlug: item.category,
    detailHref,
    href: detailHref || categoryHref(item.category, item.subcategory),
    purchasable,
    quickAdd: purchasable && !hasChoices(item),
    badges: extra.badges || [],
  };
}

/* ---------- Known records ---------- */

const fetchedAt = new Map();

/** Keeps records from an API answer and returns them as card products. */
export function rememberProducts(records) {
  const now = Date.now();
  for (const record of records) fetchedAt.set(record.id, now);
  useProductStore.getState().put(Object.fromEntries(records.map(record => [record.id, record])));
  return records.map(record => toCardProduct(record));
}

export const hasProduct = id => Boolean(recordOf(id));
/** False until the server was asked about this id. */
export const isProductKnown = id => SAMPLE_MODE || recordOf(id) !== undefined;
export const getProductById = id => (recordOf(id) ? toCardProduct(recordOf(id)) : null);

/** Resolves ids in order, skipping unknown ones (a CMS may reference removed products). */
export const getProductsByIds = (ids = [], extra) => ids.filter(hasProduct).map(id => toCardProduct(recordOf(id), extra));

const LOOKUP_LIMIT = 100;
const FRESH_MS = 60_000;
const inFlight = new Map(); // id -> promise

async function lookUp(ids) {
  const found = await apiRequest(`/products/lookup?ids=${ids.join(',')}`);
  rememberProducts(found);
  // What the server leaves out is not listed (any more).
  const missing = ids.filter(id => !found.some(record => record.id === id));
  for (const id of missing) fetchedAt.set(id, Date.now());
  if (missing.length) useProductStore.getState().put(Object.fromEntries(missing.map(id => [id, null])));
}

/**
 * Makes sure the store holds these products, no older than a minute
 * (`refresh`: asks again now). Rejects when the server can't be reached.
 */
export async function ensureProducts(ids, { refresh = false } = {}) {
  if (SAMPLE_MODE) return;
  const wanted = [...new Set(ids)];
  const foreign = wanted.filter(id => !/^[1-9]\d{0,17}$/.test(id) && !isProductKnown(id));
  if (foreign.length) useProductStore.getState().put(Object.fromEntries(foreign.map(id => [id, null]))); // saved during the preview: not a catalogue id
  const stale = wanted.filter(id => /^[1-9]\d{0,17}$/.test(id) && (refresh || Date.now() - (fetchedAt.get(id) ?? -Infinity) > FRESH_MS));
  const ask = refresh ? stale : stale.filter(id => !inFlight.has(id));
  for (let start = 0; start < ask.length; start += LOOKUP_LIMIT) {
    const batch = ask.slice(start, start + LOOKUP_LIMIT);
    const request = lookUp(batch).finally(() => { for (const id of batch) if (inFlight.get(id) === request) inFlight.delete(id); });
    for (const id of batch) inFlight.set(id, request);
  }
  await Promise.all(new Set(stale.map(id => inFlight.get(id)).filter(Boolean)));
}

/* ---------- Product details ---------- */

/**
 * Detail shape: the card shape plus variantAxes, variants, gallery,
 * description, highlights, details, warranty and `subcategoryLabel`.
 */
const toDetail = record => ({ ...toCardProduct(record), subcategoryLabel: findSubcategory(record.category, record.subcategory)?.label || null });

/** Sample catalogue only: the detail shape, or null for an unknown slug. */
export function resolveProductDetail(slug) {
  const item = samples.find(record => record.slug === slug);
  return item ? toDetail(item) : null;
}

/**
 * Resolves { product, related, accessories } for the product page, or null
 * when the product isn't listed. Rejects with AbortError when the signal aborts.
 */
export async function getProductDetail(slug, { signal } = {}) {
  if (SAMPLE_MODE) {
    return simulate(() => {
      const product = resolveProductDetail(slug);
      return product && { product, related: getRelatedProducts(product), accessories: getCompatibleAccessories(product) };
    }, SAMPLE_DELAY_MS, signal);
  }
  try {
    const { product, related, accessories } = await apiRequest(`/products/${encodeURIComponent(slug)}`, { signal });
    rememberProducts([product]);
    return { product: toDetail(product), related: rememberProducts(related), accessories: rememberProducts(accessories) };
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

const byPopularity = (a, b) => b.popularity - a.popularity;
const orderable = item => typeof item.price === 'number' && isPurchasableAvailability(item.availability);

/*
 * The next two pick from the sample catalogue. The server does the same
 * (backend/services/CatalogueService.php), so both show the same choices.
 */

/**
 * Same category, ranked by shared sub-category and tags, then popularity.
 * Orderable products come before unavailable ones.
 */
export function getRelatedProducts(product, { limit = RAIL_LIMIT } = {}) {
  if (!product) return [];
  const tags = new Set([product.subcategory, ...(product.tags || [])]);
  const score = item => (item.subcategory === product.subcategory ? 2 : 0) + [item.subcategory, ...item.tags].filter(tag => tags.has(tag)).length;
  return samples
    .filter(item => item.category === product.categorySlug && item.id !== product.id)
    .sort((a, b) => Number(orderable(b)) - Number(orderable(a)) || score(b) - score(a) || byPopularity(a, b))
    .slice(0, limit)
    .map(item => toCardProduct(item));
}

/** Accessories from the sources configured for the product's category, in priority order. */
export function getCompatibleAccessories(product, { limit = RAIL_LIMIT } = {}) {
  const sources = product ? ACCESSORY_SOURCES[product.categorySlug] : null;
  if (!sources) return [];
  const rank = item => {
    const index = sources.findIndex(source => source.category === item.category && (!source.subcategories || source.subcategories.includes(item.subcategory)));
    if (index === -1) return null;
    const sub = sources[index].subcategories ? sources[index].subcategories.indexOf(item.subcategory) : 0;
    return index * 100 + sub;
  };
  return samples
    .filter(item => item.id !== product.id && orderable(item) && rank(item) !== null)
    .sort((a, b) => rank(a) - rank(b) || byPopularity(a, b))
    // One per sub-category first, so a phone gets a case, a protector, a charger ...
    .filter((item, index, list) => list.findIndex(other => other.subcategory === item.subcategory) === index)
    .slice(0, limit)
    .map(item => toCardProduct(item));
}

/* ---------- Comparison ---------- */

/** Sample catalogue: products that can join a comparison in `group` (config/compare.js), most popular first. */
export function getComparableProducts(group, { exclude = [] } = {}) {
  const categories = new Set(categoriesInGroup(group));
  const skip = new Set(exclude);
  return samples
    .filter(item => categories.has(item.category) && !skip.has(item.id))
    .sort(byPopularity)
    .map(item => toCardProduct(item));
}

/** Products for the comparison picker, from whichever source is in use. */
export async function loadComparableProducts(group, { exclude = [], signal } = {}) {
  if (SAMPLE_MODE) return getComparableProducts(group, { exclude });
  const products = rememberProducts(await apiRequest(`/products/comparable?group=${encodeURIComponent(group)}`, { signal }));
  return products.filter(product => !exclude.includes(product.id));
}
