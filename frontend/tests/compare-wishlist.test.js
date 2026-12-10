import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_COMPARE, categoriesInGroup, compareGroupLabel, compareGroupOf } from '../src/config/compare.js';
import { navCategories } from '../src/config/navigation.js';
import { getComparableProducts, getProductsByIds } from '../src/services/productService.js';
import { cleanCompareState, compareSnapshot, useCompareStore } from '../src/store/compareStore.js';
import { MAX_WISHLIST, cleanWishlistState, selectWishlistCount, useWishlistStore, wishlistSnapshot } from '../src/store/wishlistStore.js';
import { buildComparison, onlyDifferences, priceSummary } from '../src/utils/compare.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import { compareHref, hrefFor, readRoute } from '../src/utils/routes.js';
import { cleanItems } from '../src/utils/savedList.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const phones = getComparableProducts('smartphones');
const laptop = getComparableProducts('laptops')[0];

/* ---------- Shared list shape and merge rules ---------- */

test('saved lists: v1 id arrays migrate, invalid and repeated entries are dropped', () => {
  assert.deepEqual(cleanItems(['s-001', 's-002', 's-001', 42, '', null], { fallbackTime: 5 }), [
    { productId: 's-001', variantId: null, addedAt: 5 },
    { productId: 's-002', variantId: null, addedAt: 5 },
  ]);
  assert.deepEqual(cleanItems([{ productId: 's-003', variantId: 7, addedAt: -1 }]), [{ productId: 's-003', variantId: null, addedAt: 0 }]);
  assert.deepEqual(cleanItems('nope'), []);
  assert.equal(cleanItems(['a', 'b', 'c'], { max: 2 }).length, 2);
});

/* ---------- Compare store ---------- */

test('compare groups: every category is its own group by default', () => {
  for (const category of navCategories) {
    assert.equal(compareGroupOf(category.slug), category.slug);
    assert.deepEqual(categoriesInGroup(category.slug), [category.slug]);
    assert.equal(compareGroupLabel(category.slug), category.label);
  }
  assert.equal(compareGroupOf(null), null);
});

test('compare store: v1 session selections migrate to the versioned shape', () => {
  const migrated = cleanCompareState({ category: 'smartphones', productIds: ['s-001', 's-031', 's-001', 's-032', 's-034', 's-035'] });
  assert.equal(migrated.group, 'smartphones');
  assert.deepEqual(migrated.productIds, ['s-001', 's-031', 's-032', 's-034']);
  assert.ok(migrated.items.every(item => item.variantId === null));
  assert.deepEqual(cleanCompareState({ category: 'smartphones', productIds: [] }).group, null);
  assert.deepEqual(cleanCompareState('junk').items, []);
});

test('compare store: replace keeps the column, restore puts an item back where it was', () => {
  const compare = useCompareStore.getState();
  compare.clear();
  const [a, b, c, d] = phones;
  for (const product of [a, b, c]) assert.equal(useCompareStore.getState().add(product), 'added');
  assert.equal(useCompareStore.getState().replace(b.id, d), 'replaced');
  assert.deepEqual(useCompareStore.getState().productIds, [a.id, d.id, c.id]);
  assert.equal(useCompareStore.getState().replace(b.id, d), 'missing');
  assert.equal(useCompareStore.getState().replace(a.id, c), 'exists');
  assert.equal(useCompareStore.getState().replace(a.id, laptop), 'other-category');

  const removed = useCompareStore.getState().items[1];
  useCompareStore.getState().remove(d.id);
  assert.equal(useCompareStore.getState().restore(removed, 1, 'smartphones'), true);
  assert.deepEqual(useCompareStore.getState().productIds, [a.id, d.id, c.id]);
  assert.equal(useCompareStore.getState().restore(removed, 1, 'smartphones'), false, 'already back');

  useCompareStore.getState().replaceWith(laptop);
  assert.equal(useCompareStore.getState().restore(removed, 0, 'smartphones'), false, 'never mixes groups');
  const snapshot = compareSnapshot(useCompareStore.getState());
  assert.deepEqual(Object.keys(snapshot).sort(), ['group', 'items', 'updatedAt', 'version']);
  assert.equal(snapshot.version, 2);
  assert.ok(snapshot.items.every(item => !('price' in item)), 'selections never store prices');
  useCompareStore.getState().clear();
  assert.equal(useCompareStore.getState().group, null);
});

/* ---------- Wishlist store ---------- */

test('wishlist store: migrates v1, remembers variants, restores at the old position and stays bounded', () => {
  assert.deepEqual(cleanWishlistState(['s-001', 's-002', 's-001']).productIds, ['s-001', 's-002']);
  assert.equal(cleanWishlistState(Array.from({ length: MAX_WISHLIST + 5 }, (_, i) => `x-${i}`)).items.length, MAX_WISHLIST);

  const wishlist = useWishlistStore.getState();
  wishlist.clear();
  assert.equal(wishlist.toggle('s-001', { variantId: 's-001-v2' }), true);
  useWishlistStore.getState().add('s-002');
  useWishlistStore.getState().add('s-003');
  assert.equal(useWishlistStore.getState().items[0].variantId, 's-001-v2');
  useWishlistStore.getState().add('s-001', { variantId: 's-001-v3' });
  assert.equal(useWishlistStore.getState().items.length, 3, 'saving again does not duplicate');
  assert.equal(useWishlistStore.getState().items[0].variantId, 's-001-v3', 'saving again updates the option');
  useWishlistStore.getState().setVariant('s-002', 's-002-v1');
  assert.equal(useWishlistStore.getState().items[1].variantId, 's-002-v1');

  const item = useWishlistStore.getState().items[1];
  useWishlistStore.getState().remove('s-002');
  assert.deepEqual(useWishlistStore.getState().productIds, ['s-001', 's-003']);
  useWishlistStore.getState().restore(item, 1);
  assert.deepEqual(useWishlistStore.getState().productIds, ['s-001', 's-002', 's-003']);
  assert.equal(selectWishlistCount(useWishlistStore.getState()), 3);
  assert.deepEqual(Object.keys(wishlistSnapshot(useWishlistStore.getState())).sort(), ['items', 'updatedAt', 'version']);
  useWishlistStore.getState().clear();
});

/* ---------- Comparison table ---------- */

test('comparison: summary and template rows, differences flagged, options listed, no scores', () => {
  const products = phones.slice(0, 3);
  const { groups, rowCount, differenceCount } = buildComparison(products);
  assert.equal(groups[0].title, 'Summary');
  assert.deepEqual(groups[0].rows.map(row => row.label), ['Price', 'Availability']);
  const rows = groups.flatMap(group => group.rows);
  assert.equal(rows.length, rowCount);
  assert.equal(rows.filter(row => row.differs).length, differenceCount);
  assert.ok(differenceCount > 0 && differenceCount < rowCount);
  for (const row of rows) {
    assert.equal(row.values.length, products.length);
    assert.doesNotMatch(row.label, /\b(score|rating|rank|best|winner)s?\b/i, 'no artificial scores');
  }
  assert.ok(rows.find(row => row.label === 'Brand').differs);

  // Rows the template marks unknown stay null (to be confirmed) and do not count as a difference.
  const unknown = rows.find(row => row.values.every(value => value === null));
  assert.ok(unknown && !unknown.differs);

  // An option axis lists every option offered, not just the default one.
  const storage = rows.find(row => row.label === 'Storage');
  const first = products[0];
  const offered = first.variantAxes.find(axis => axis.key === 'storage').options.map(option => option.label);
  assert.deepEqual(storage.values[0].split(', '), offered);

  const diff = onlyDifferences(groups);
  assert.ok(diff.every(group => group.rows.length && group.rows.every(row => row.differs)));
  assert.ok(buildComparison([first]).groups.flatMap(group => group.rows).every(row => !row.differs), 'one product has nothing to differ from');
});

test('comparison: rows that do not apply to a product are "not listed" and count as a difference', () => {
  const [a] = getComparableProducts('mobile-accessories');
  // Same product without its catalogue facets: facet rows no longer apply to it.
  const fake = { ...a, id: 'fake', specs: {}, variantAxes: [], variants: a.variants.slice(0, 1) };
  const rows = buildComparison([a, fake]).groups.flatMap(group => group.rows);
  const notListed = rows.filter(row => row.values[1] === undefined && row.values[0] !== undefined);
  assert.ok(notListed.length > 0);
  for (const row of notListed) assert.equal(row.differs, true, row.label);
  assert.equal(priceSummary({ price: null, variants: [] }).amount, null, 'unknown prices stay unknown');
});

test('comparable products stay in the group and skip the current selection', () => {
  const exclude = phones.slice(0, 2).map(product => product.id);
  const options = getComparableProducts('smartphones', { exclude });
  assert.equal(options.length, phones.length - 2);
  assert.ok(options.every(product => product.categorySlug === 'smartphones' && !exclude.includes(product.id)));
  assert.equal(getProductsByIds(['missing']).length, 0);
  assert.ok(MAX_COMPARE === 4);
});

/* ---------- Routes and styles ---------- */

test('compare and wishlist routes', () => {
  assert.equal(compareHref(), '#/compare');
  assert.equal(hrefFor({ route: 'compare' }), '#/compare');
  assert.deepEqual(readRoute('#/compare'), { type: 'compare' });
  assert.deepEqual(readRoute('#/wishlist'), { type: 'wishlist' });
  assert.deepEqual(readRoute('#/compare/extra'), { type: 'not-found' });
  assert.equal(describeRoute({ type: 'compare' }).title, 'Compare products');
  const app = read('../src/App.jsx');
  assert.match(app, /path="\/compare"/);
  assert.match(app, /path="\/wishlist"/);
});

test('the comparison tray is global and the catalogue no longer renders its own', () => {
  assert.match(read('../src/layouts/MainLayout.jsx'), /\['cart', 'checkout', 'order-confirmation', 'compare'\]\.includes\(routeType\) && <CompareTray \/>/);
  assert.doesNotMatch(read('../src/pages/CataloguePage.jsx'), /CompareTray/);
});
