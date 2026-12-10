import test from 'node:test';
import assert from 'node:assert/strict';
import { AVAILABILITY, PAGE_SIZE, SORT_OPTIONS, getSpecFilters, specFilters, specValueLabel } from '../src/config/catalogue.js';
import { findCategory, findSubcategory, navCategories } from '../src/config/navigation.js';
import { SAMPLE_BRANDS, sampleProducts } from '../src/mocks/products.js';
import { getCatalogue, resolveCatalogue } from '../src/services/catalogueService.js';
import { getProductById } from '../src/services/productService.js';
import { queryCatalogue, scopeProducts, sortProducts, paginate } from '../src/utils/catalogueFilters.js';
import {
  RESERVED_PARAMS, activeFilterChips, sanitizeCatalogueState, clearFilters, countActiveFilters, emptyCatalogueState, parseCatalogueQuery,
  serializeCatalogueQuery, setPage, setPriceRange, setSort, setView, toggleFilter,
} from '../src/utils/catalogueQuery.js';
import { pageItems } from '../src/utils/pagination.js';
import { formatPrice } from '../src/utils/formatPrice.js';
import { categoryHref, hrefFor, readRoute, shopHref } from '../src/utils/routes.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import { useCartStore, selectCartCount, MAX_LINE_QUANTITY } from '../src/store/cartStore.js';
import { useWishlistStore, selectWishlistCount } from '../src/store/wishlistStore.js';
import { MAX_COMPARE, useCompareStore } from '../src/store/compareStore.js';

const run = (state, extra = {}) => queryCatalogue(sampleProducts, { state, brands: SAMPLE_BRANDS, pageSize: PAGE_SIZE, ...extra });
const phones = { category: 'smartphones', specFilters: getSpecFilters('smartphones') };
// Intl separates the currency code with a no-break space; compare with plain spaces.
const plain = value => (value === null ? null : value.replace(/ /g, ' '));

/* ---------- Configuration and sample data ---------- */

test('specification filters: known categories, unique keys and values, no reserved names', () => {
  for (const [slug, filters] of Object.entries(specFilters)) {
    assert.ok(findCategory(slug), `${slug} is not a category`);
    const keys = filters.map(filter => filter.key);
    assert.equal(new Set(keys).size, keys.length, `${slug} repeats a key`);
    for (const filter of filters) {
      assert.ok(!RESERVED_PARAMS.includes(filter.key), `${slug}.${filter.key} collides with a reserved parameter`);
      const values = filter.options.map(option => option.value);
      assert.equal(new Set(values).size, values.length, `${slug}.${filter.key} repeats a value`);
    }
  }
  for (const category of navCategories) assert.ok(getSpecFilters(category.slug).length > 0, `${category.slug} has no specification filters`);
  assert.deepEqual(getSpecFilters(null), []);
  assert.deepEqual(SORT_OPTIONS.map(option => option.value), ['popular', 'newest', 'price-asc', 'price-desc']);
});

test('every sample product fits the catalogue data contract', () => {
  const brands = new Set(SAMPLE_BRANDS.map(brand => brand.slug));
  const availability = new Set(AVAILABILITY.map(item => item.value));
  const today = new Date().toISOString().slice(0, 10);
  for (const item of sampleProducts) {
    assert.ok(findSubcategory(item.category, item.subcategory), `${item.id}: ${item.category}/${item.subcategory}`);
    for (const tag of item.tags) assert.ok(findSubcategory(item.category, tag), `${item.id} tag ${tag}`);
    assert.ok(brands.has(item.brand), `${item.id} brand`);
    assert.ok(Number.isInteger(item.price) && item.price > 0, `${item.id} price`);
    assert.equal(item.currency, 'LKR');
    assert.ok(availability.has(item.availability), `${item.id} availability`);
    assert.ok(Number.isInteger(item.popularity) && item.popularity >= 0 && item.popularity <= 100, `${item.id} popularity`);
    assert.match(item.releasedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(item.releasedAt <= today, `${item.id} is released in the future`);
    assert.ok(item.sku.startsWith('SAMPLE-'), `${item.id} sku`);
    for (const [key, value] of Object.entries(item.specs)) {
      assert.ok(specValueLabel(item.category, key, value), `${item.id}: ${key}=${value} is not a configured option`);
    }
    assert.ok(item.variants.length >= 1, `${item.id} has at least one variant`);
    assert.equal(item.price, Math.min(...item.variants.map(variant => variant.price)), `${item.id} price is its cheapest variant`);
  }
  for (const category of navCategories) {
    assert.ok(scopeProducts(sampleProducts, { category: category.slug }).length >= 8, `${category.slug} needs enough samples to test filters`);
  }
});

/* ---------- URL state ---------- */

test('query parsing accepts valid values and drops malformed ones', () => {
  const state = parseCatalogueQuery('brand=brand-b,brand-a,brand-a,Bad Value&availability=in-stock&storage=256-gb&ram=8-gb&unknown=x&min=90000&max=50000&sort=price-desc&view=list&page=3', { specKeys: ['storage', 'ram'] });
  assert.deepEqual(state.brands, ['brand-b', 'brand-a']);
  assert.deepEqual(state.availability, ['in-stock']);
  assert.deepEqual(state.specs, { storage: ['256-gb'], ram: ['8-gb'] });
  assert.equal(state.minPrice, 50000, 'min and max are swapped when reversed');
  assert.equal(state.maxPrice, 90000);
  assert.equal(state.sort, 'price-desc');
  assert.equal(state.view, 'list');
  assert.equal(state.page, 3);

  const fallback = parseCatalogueQuery('sort=cheapest&view=table&page=0&min=-5&max=abc&storage=256-gb');
  assert.deepEqual(fallback, emptyCatalogueState(), 'unknown sort/view, bad numbers and keys outside the category are ignored');
  assert.equal(parseCatalogueQuery('page=2.5').page, 1);
  assert.deepEqual(parseCatalogueQuery('brand=%3Cscript%3E').brands, []);
});

test('query serialisation is canonical and round-trips', () => {
  const specKeys = ['storage', 'ram'];
  const state = { ...emptyCatalogueState(), brands: ['brand-c', 'brand-a'], specs: { ram: ['8-gb'], storage: ['512-gb', '128-gb'] }, minPrice: 1000, sort: 'newest', view: 'list', page: 2 };
  const query = serializeCatalogueQuery(state, { specKeys });
  assert.equal(query, 'brand=brand-a,brand-c&storage=128-gb,512-gb&ram=8-gb&min=1000&sort=newest&view=list&page=2');
  assert.equal(serializeCatalogueQuery(parseCatalogueQuery(query, { specKeys }), { specKeys }), query);
  assert.equal(serializeCatalogueQuery(emptyCatalogueState()), '', 'defaults are omitted');
});

test('unknown filter values are dropped from the state and the canonical query', () => {
  const parsed = parseCatalogueQuery('brand=brand-a,BAD&availability=sold-out&storage=256-gb,999-gb', { specKeys: ['storage'] });
  const clean = sanitizeCatalogueState(parsed, { brands: ['brand-a'], availability: ['in-stock'], specs: { storage: ['256-gb'] } });
  assert.deepEqual([clean.brands, clean.availability, clean.specs], [['brand-a'], [], { storage: ['256-gb'] }]);
  assert.equal(resolveCatalogue({ category: 'smartphones', query: 'page=99&brand=brand-a,BAD&foo=1&min=abc' }).query, 'brand=brand-a');
});

test('state helpers reset to page 1 on every filter change and keep sort/view when clearing', () => {
  let state = { ...emptyCatalogueState(), page: 4, sort: 'newest', view: 'list' };
  state = toggleFilter(state, 'brands', 'brand-a');
  assert.equal(state.page, 1);
  state = toggleFilter(setPage(state, 3), 'storage', '256-gb');
  assert.deepEqual(state.specs, { storage: ['256-gb'] });
  assert.equal(state.page, 1);
  state = toggleFilter(state, 'availability', 'in-stock');
  state = setPriceRange(state, 90000, 10000);
  assert.deepEqual([state.minPrice, state.maxPrice], [10000, 90000]);
  assert.equal(countActiveFilters(state), 4);
  assert.deepEqual(toggleFilter(state, 'storage', '256-gb').specs, {}, 'removing the last value drops the key');
  const cleared = clearFilters(state);
  assert.equal(countActiveFilters(cleared), 0);
  assert.equal(cleared.sort, 'newest');
  assert.equal(cleared.view, 'list');
  assert.equal(setSort(state, 'nope').sort, 'popular');
  assert.equal(setView(state, 'nope').view, 'grid');
  assert.equal(setPage(state, -2).page, 1);
});

test('active filter chips use facet labels and format the price range in LKR', () => {
  const state = setPriceRange(toggleFilter(toggleFilter(emptyCatalogueState(), 'brands', 'brand-a'), 'storage', '256-gb'), 50000, 150000);
  const { facets } = resolveCatalogue({ category: 'smartphones', query: serializeCatalogueQuery(state) });
  const chips = activeFilterChips(state, facets, 'LKR');
  assert.deepEqual(chips.map(chip => plain(chip.label)), ['Brand A', 'Storage: 256 GB', 'LKR 50,000 – LKR 150,000']);
  assert.equal(plain(activeFilterChips(setPriceRange(emptyCatalogueState(), null, 9000), null, 'LKR')[0].label), 'Up to LKR 9,000');
});

/* ---------- Filtering, facets, sorting and pagination ---------- */

test('filters combine: category, sub-category or tag, brand, availability, price and specifications', () => {
  const all = run(emptyCatalogueState());
  assert.equal(all.total, sampleProducts.length);

  const sub = queryCatalogue(sampleProducts, { category: 'smartphones', sub: '5g-phones', state: emptyCatalogueState(), brands: SAMPLE_BRANDS, pageSize: 100 });
  assert.ok(sub.items.every(item => item.subcategory === '5g-phones' || item.tags.includes('5g-phones')));
  assert.ok(sub.items.some(item => item.subcategory !== '5g-phones'), 'tags place products in shared sub-categories');

  let state = toggleFilter(emptyCatalogueState(), 'brands', 'brand-a');
  state = toggleFilter(state, 'storage', '256-gb');
  state = setPriceRange(state, 100000, 250000);
  const result = run(state, { ...phones, pageSize: 100 });
  assert.ok(result.total > 0);
  for (const item of result.items) {
    assert.equal(item.category, 'smartphones');
    assert.equal(item.brand, 'brand-a');
    assert.equal(item.specs.storage, '256-gb');
    assert.ok(item.price >= 100000 && item.price <= 250000);
  }
  const outOnly = run(toggleFilter(emptyCatalogueState(), 'availability', 'out-of-stock'), { pageSize: 100 });
  assert.ok(outOnly.items.every(item => item.availability === 'out-of-stock'));
});

test('facet counts are disjunctive within a group and conjunctive across groups', () => {
  const brandA = toggleFilter(emptyCatalogueState(), 'brands', 'brand-a');
  const { facets, total } = run(brandA, phones);
  const brandCount = slug => facets.brands.find(option => option.value === slug)?.count;
  const inScope = slug => scopeProducts(sampleProducts, { category: 'smartphones' }).filter(item => item.brand === slug).length;
  assert.equal(brandCount('brand-b'), inScope('brand-b'), 'other brands keep their full count');
  assert.equal(facets.brands.find(option => option.value === 'brand-a').selected, true);
  const availabilityTotal = facets.availability.reduce((sum, option) => sum + option.count, 0);
  assert.equal(availabilityTotal, total, 'other groups count within the brand selection');
  assert.ok(facets.specs.every(facet => facet.options.length > 1), 'single-option facets are hidden');
  assert.ok(facets.price.min <= facets.price.max);
});

test('a selected value stays visible even when nothing matches it', () => {
  const state = toggleFilter(toggleFilter(emptyCatalogueState(), 'brands', 'brand-h'), 'storage', '64-gb');
  const result = run(state, phones);
  assert.equal(result.total, 0);
  const storage = result.facets.specs.find(facet => facet.key === 'storage');
  assert.ok(storage.options.find(option => option.value === '64-gb').selected);
  assert.ok(result.facets.brands.find(option => option.value === 'brand-h').selected);
});

test('sorting: popularity, newest and price in both directions (unknown prices last)', () => {
  const items = [
    { id: 'a', name: 'A', price: 300, popularity: 10, releasedAt: '2026-01-01' },
    { id: 'b', name: 'B', price: null, popularity: 90, releasedAt: '2026-03-01' },
    { id: 'c', name: 'C', price: 100, popularity: 50, releasedAt: '2025-12-01' },
  ];
  const ids = sort => sortProducts(items, sort).map(item => item.id);
  assert.deepEqual(ids('popular'), ['b', 'c', 'a']);
  assert.deepEqual(ids('newest'), ['b', 'a', 'c']);
  assert.deepEqual(ids('price-asc'), ['c', 'a', 'b']);
  assert.deepEqual(ids('price-desc'), ['a', 'c', 'b']);
  assert.deepEqual(ids('unknown'), ids('popular'));
  assert.equal(items[0].id, 'a', 'sorting does not mutate the source');
});

test('pagination slices pages, clamps out-of-range pages and builds a compact page list', () => {
  const list = Array.from({ length: 30 }, (_, index) => index);
  assert.deepEqual(paginate(list, 1, 12), { items: list.slice(0, 12), page: 1, pageCount: 3, start: 1, end: 12 });
  assert.equal(paginate(list, 99, 12).page, 3);
  assert.deepEqual(paginate(list, 3, 12).items, list.slice(24));
  assert.deepEqual(paginate([], 1, 12), { items: [], page: 1, pageCount: 1, start: 0, end: 0 });
  assert.deepEqual(pageItems(1, 1), [1]);
  assert.deepEqual(pageItems(1, 3), [1, 2, 3]);
  assert.deepEqual(pageItems(5, 9), [1, 'gap', 4, 5, 6, 'gap', 9]);
  assert.deepEqual(pageItems(3, 9), [1, 2, 3, 4, 'gap', 9], 'a single missing page is shown, not elided');
});

/* ---------- Service response ---------- */

test('catalogue service returns API-shaped responses with canonical queries', () => {
  const response = resolveCatalogue({ category: 'laptops', query: 'page=99&brand=brand-f&ram=16-gb&sort=price-asc' });
  for (const key of ['items', 'total', 'scopeTotal', 'page', 'pageCount', 'pageSize', 'start', 'end', 'facets', 'categories', 'subcategories', 'state', 'query', 'requestQuery']) {
    assert.ok(key in response, `response.${key}`);
  }
  assert.equal(response.page, response.pageCount, 'out-of-range page is clamped');
  assert.equal(response.query, `brand=brand-f&ram=16-gb&sort=price-asc${response.page > 1 ? `&page=${response.page}` : ''}`);
  const prices = response.items.map(item => item.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.ok(response.items.every(item => item.brand === 'Brand F' && item.currency === 'LKR'));
  assert.equal(response.categories.reduce((sum, item) => sum + item.count, 0), sampleProducts.length);
  assert.ok(response.subcategories.length > 0 && response.subcategories.every(item => item.count > 0));

  const shop = resolveCatalogue({ query: '' });
  assert.equal(shop.total, sampleProducts.length);
  assert.equal(shop.items.length, PAGE_SIZE);
  assert.deepEqual(shop.subcategories, []);
  assert.deepEqual(shop.facets.specs, [], 'specification filters appear on category pages only');
});

test('card shape: quick add only for purchasable products without options', () => {
  const withOptions = getProductById('s-001');
  assert.equal(withOptions.purchasable, true);
  assert.equal(withOptions.quickAdd, false, 'colour must be chosen in quick view');
  const simple = getProductById('s-012');
  assert.equal(simple.quickAdd, true);
  const outOfStock = getProductById('s-038');
  assert.equal(outOfStock.availability, 'out-of-stock');
  assert.equal(outOfStock.purchasable, false);
  assert.equal(outOfStock.quickAdd, false);
  assert.equal(getProductById('missing'), null);
});

test('getCatalogue resolves asynchronously and honours abort', async () => {
  const response = await getCatalogue({ category: 'audio-devices', query: 'view=list' });
  assert.equal(response.state.view, 'list');
  const controller = new AbortController();
  const pending = getCatalogue({}, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, error => error.name === 'AbortError');
});

/* ---------- Routes and formatting ---------- */

test('shop and category routes carry their query string', () => {
  assert.equal(shopHref(), '#/shop');
  assert.equal(shopHref('sort=newest'), '#/shop?sort=newest');
  assert.equal(categoryHref('laptops', undefined, 'brand=brand-e'), '#/shop/laptops?brand=brand-e');
  assert.deepEqual(readRoute(categoryHref('smartphones', '5g-phones', 'page=2')), { type: 'category', category: 'smartphones', sub: '5g-phones', query: 'page=2' });
  assert.deepEqual(readRoute(shopHref('brand=brand-a,brand-b')), { type: 'shop', query: 'brand=brand-a,brand-b' });
  assert.equal(hrefFor({ route: 'shop' }), '#/shop');
  assert.equal(describeRoute(readRoute('#/shop')).title, 'All products');
  assert.deepEqual(describeRoute(readRoute('#/shop/laptops')).crumbs.map(crumb => crumb.label), ['Home', 'Shop', 'Laptops']);
});

test('prices format as LKR without decimals for whole amounts', () => {
  assert.equal(plain(formatPrice(129990, 'LKR')), 'LKR 129,990');
  assert.equal(plain(formatPrice(1990.5, 'LKR')), 'LKR 1,990.50');
  assert.equal(formatPrice(129990, null), null, 'no currency, no price');
});

/* ---------- Stores ---------- */

test('cart: adds lines per product and option, merges quantities and caps them', () => {
  const cart = useCartStore.getState();
  cart.clear();
  cart.addItem('s-012');
  cart.addItem('s-012', { quantity: 2 });
  cart.addItem('s-001', { variantId: 's-001-graphite-256-gb' });
  cart.addItem('s-001', { variantId: 's-001-silver-256-gb' });
  assert.equal(useCartStore.getState().items.length, 3);
  assert.equal(selectCartCount(useCartStore.getState()), 5);
  const capped = useCartStore.getState().addItem('s-012', { quantity: 50 });
  assert.equal(capped.quantity, MAX_LINE_QUANTITY);
  assert.equal(capped.capped, true);
  assert.equal(useCartStore.getState().addItem('s-012').added, 0, 'nothing is added past the cap');
  assert.ok(useCartStore.getState().items.every(line => !('price' in line)), 'the cart never stores prices');
  assert.throws(() => cart.addItem(''), TypeError);
  cart.clear();
});

test('wishlist toggles product ids', () => {
  const wishlist = useWishlistStore.getState();
  wishlist.clear();
  assert.equal(wishlist.toggle('s-001'), true);
  assert.equal(useWishlistStore.getState().toggle('s-002'), true);
  assert.equal(useWishlistStore.getState().toggle('s-001'), false);
  assert.deepEqual(useWishlistStore.getState().productIds, ['s-002']);
  assert.equal(selectWishlistCount(useWishlistStore.getState()), 1);
  wishlist.clear();
});

test('comparison holds up to four products from one category', () => {
  const compare = useCompareStore.getState();
  compare.clear();
  const phone = id => ({ id, categorySlug: 'smartphones' });
  assert.equal(compare.add(phone('s-001')), 'added');
  assert.equal(useCompareStore.getState().add(phone('s-001')), 'exists');
  assert.equal(useCompareStore.getState().add({ id: 's-005', categorySlug: 'laptops' }), 'other-category');
  for (const id of ['s-002', 's-003', 's-004']) assert.equal(useCompareStore.getState().add(phone(id)), 'added');
  assert.equal(useCompareStore.getState().productIds.length, MAX_COMPARE);
  assert.equal(useCompareStore.getState().add(phone('s-031')), 'full');
  useCompareStore.getState().replaceWith({ id: 's-005', categorySlug: 'laptops' });
  assert.deepEqual(useCompareStore.getState(), { ...useCompareStore.getState(), group: 'laptops', productIds: ['s-005'] });
  useCompareStore.getState().remove('s-005');
  assert.equal(useCompareStore.getState().group, null, 'an empty comparison has no group');
});

