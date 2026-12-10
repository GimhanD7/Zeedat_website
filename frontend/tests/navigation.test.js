import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { navCategories, accountLinks, announcement, findCategory, findSubcategory } from '../src/config/navigation.js';
import { sampleBrands } from '../src/mocks/brands.js';
import { sampleProducts as sampleSearchProducts } from '../src/mocks/products.js';
import { getSearchSuggestions } from '../src/services/searchService.js';
import { buildSuggestions, normalize } from '../src/utils/searchSuggestions.js';
import { addRecentSearch, removeRecentSearch, RECENT_SEARCH_LIMIT } from '../src/utils/recentSearches.js';
import { slugify } from '../src/utils/slug.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import {
  readRoute, categoryHref, brandHref, brandsHref, searchHref, cartHref, wishlistHref, repairsHref, accountHref, homeHref, hrefFor, productHref,
} from '../src/utils/routes.js';

const publicFile = path => new URL(`../public${path}`, import.meta.url);

test('navigation covers the eight agreed catalogue categories in order', () => {
  assert.deepEqual(navCategories.map(category => category.label), [
    'Smartphones', 'Laptops', 'Desktop Computers', 'Mobile Accessories', 'Computer Accessories', 'Gaming Accessories', 'Audio Devices', 'Storage & Networking',
  ]);
});

test('navigation taxonomy is well formed: unique slugs, non-empty groups, local feature images when set', () => {
  assert.equal(new Set(navCategories.map(category => category.slug)).size, navCategories.length);
  for (const category of navCategories) {
    assert.ok(category.groups.length >= 3, `${category.label} needs at least 3 groups`);
    const slugs = category.groups.flatMap(group => group.links.map(link => link.slug));
    assert.equal(new Set(slugs).size, slugs.length, `${category.label} has duplicate sub-category slugs`);
    for (const group of category.groups) assert.ok(group.links.length > 0, `${category.label} / ${group.title} is empty`);
    assert.ok(category.feature.title, `${category.label} needs a feature title`);
    if (category.feature.image) assert.ok(existsSync(publicFile(category.feature.image)), `missing ${category.feature.image}`);
  }
});

test('every navigation link builds a route that parses back to a describable page', () => {
  for (const category of navCategories) {
    assert.deepEqual(readRoute(categoryHref(category.slug)), { type: 'category', category: category.slug, sub: null, query: '' });
    assert.ok(describeRoute(readRoute(categoryHref(category.slug))));
    for (const group of category.groups) {
      for (const link of group.links) {
        const route = readRoute(categoryHref(category.slug, link.slug));
        assert.deepEqual(route, { type: 'category', category: category.slug, sub: link.slug, query: '' });
        assert.equal(describeRoute(route).title, link.label);
      }
    }
  }
  for (const brand of sampleBrands) assert.equal(describeRoute(readRoute(brandHref(brand.slug))).title, brand.name);
  for (const link of accountLinks) assert.ok(describeRoute(readRoute(hrefFor(link))), link.label);
  assert.ok(describeRoute(readRoute(hrefFor(announcement.link))));
  for (const href of [brandsHref(), cartHref(), wishlistHref(), repairsHref(), accountHref(), accountHref('sign-in'), accountHref('register')]) {
    assert.ok(describeRoute(readRoute(href)), href);
  }
});

test('readRoute keeps existing behaviour and rejects malformed paths', () => {
  for (const hash of ['', '#', '#/', '#collection', '#main']) assert.deepEqual(readRoute(hash), { type: 'home' });
  assert.equal(homeHref(), '#/');
  assert.deepEqual(readRoute(productHref('phone')), { type: 'product', slug: 'phone', variant: null });
  assert.deepEqual(readRoute('#/shop'), { type: 'shop', query: '' });
  for (const hash of ['#/shop/', '#/shop/a/b/c', '#/brands/a/b', '#/cart/x', '#/search/x', '#/account/a/b', '#/nope', '#/shop/%ZZ']) {
    assert.equal(readRoute(hash).type, 'not-found', hash);
  }
  assert.equal(describeRoute(readRoute('#/shop/not-a-department')), null);
  assert.equal(describeRoute(readRoute('#/shop/gaming-accessories/not-a-sub')), null);
  assert.equal(describeRoute(readRoute('#/brands/unknown-brand')), null);
  assert.equal(describeRoute(readRoute('#/account/unknown')), null);
});

test('search routes round-trip any text safely', () => {
  for (const query of ['usb-c charger', 'R&D 100%', 'café', '  spaced  ', 'a?b=c#d']) {
    assert.deepEqual(readRoute(searchHref(query)), { type: 'search', query: query.trim() });
  }
  assert.deepEqual(readRoute('#/search'), { type: 'search', query: '' });
});

test('slugify produces stable URL-safe slugs', () => {
  assert.equal(slugify('Cases & covers'), 'cases-covers');
  assert.equal(slugify('Memory (RAM)'), 'memory-ram');
  assert.equal(slugify('2-in-1 laptops'), '2-in-1-laptops');
  assert.equal(slugify('Routers & mesh Wi-Fi'), 'routers-mesh-wi-fi');
  assert.equal(slugify('Café  Pro'), 'cafe-pro');
});

test('sample search products point at real sub-categories', () => {
  for (const item of sampleSearchProducts) {
    assert.ok(findSubcategory(item.category, item.subcategory), `${item.name} -> ${item.category}/${item.subcategory}`);
    if (item.image) assert.ok(existsSync(publicFile(item.image)), item.image);
  }
  assert.equal(new Set(sampleSearchProducts.map(item => item.id)).size, sampleSearchProducts.length);
});

test('suggestions: minimum length, prefix matching, ranking and limits', () => {
  const index = {
    products: [{ name: 'Wireless mouse' }, { name: 'Mouse pad' }, { name: 'Gaming mouse', keywords: 'esports' }, { name: 'Keyboard', keywords: 'typing' }],
    categories: [{ label: 'Mice' }, { label: 'Mouse pads' }],
    brands: [{ name: 'Logitech' }],
  };
  assert.deepEqual(buildSuggestions(index, 'm'), { products: [], categories: [], brands: [] });
  const mouse = buildSuggestions(index, 'mou');
  assert.equal(mouse.products[0].name, 'Mouse pad', 'leading match ranks first');
  assert.equal(mouse.products.length, 3);
  assert.deepEqual(mouse.categories.map(item => item.label), ['Mouse pads']);
  assert.deepEqual(buildSuggestions(index, 'wire mou').products.map(item => item.name), ['Wireless mouse'], 'all words must match');
  assert.deepEqual(buildSuggestions(index, 'typing').products.map(item => item.name), ['Keyboard'], 'keywords are searched');
  assert.deepEqual(buildSuggestions(index, 'LOGI').brands.map(item => item.name), ['Logitech'], 'case-insensitive');
  assert.equal(buildSuggestions(index, 'mouse', { products: 1, categories: 1, brands: 1 }).products.length, 1);
  assert.equal(normalize('Café  USB-C'), 'cafe usb c');
});

test('search service returns grouped suggestions and honours abort', async () => {
  const result = await getSearchSuggestions('charger');
  assert.ok(result.products.some(item => item.name.includes('charger')));
  assert.ok(result.categories.some(item => item.label === 'Chargers & adapters'));
  for (const item of [...result.products, ...result.categories]) assert.ok(readRoute(item.href).type !== 'not-found', item.href);
  const brands = await getSearchSuggestions('sams');
  assert.deepEqual(brands.brands.map(item => item.name), ['Samsung']);

  const controller = new AbortController();
  const pending = getSearchSuggestions('phone', { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, error => error.name === 'AbortError');
});

test('recent searches de-duplicate, trim, cap and ignore noise', () => {
  let list = [];
  for (const term of ['laptop', 'Phone case', ' LAPTOP ', 'x', '', '   ']) list = addRecentSearch(list, term);
  assert.deepEqual(list, ['LAPTOP', 'Phone case']);
  for (let index = 0; index < 10; index += 1) list = addRecentSearch(list, `term ${index}`);
  assert.equal(list.length, RECENT_SEARCH_LIMIT);
  assert.equal(list[0], 'term 9');
  assert.deepEqual(removeRecentSearch(['a b', 'c d'], 'a b'), ['c d']);
  assert.equal(addRecentSearch([], 'x'.repeat(200))[0].length, 80);
});

test('helpers resolve known categories and reject unknown ones', () => {
  assert.equal(findCategory('gaming-accessories').label, 'Gaming Accessories');
  assert.equal(findCategory('gaming'), null, 'the old department slug is gone');
  assert.equal(findCategory('toys'), null);
  assert.equal(findSubcategory('desktop-computers', 'memory-ram').label, 'Memory (RAM)');
  assert.throws(() => hrefFor({ route: 'nowhere' }));
});
