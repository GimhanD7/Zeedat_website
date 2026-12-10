import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { sampleProducts } from '../src/mocks/products.js';
import { ACCESSORY_SOURCES, PURCHASE_POLICIES, SPEC_TEMPLATES } from '../src/config/productDetail.js';
import { normalizeWhatsAppNumber, WHATSAPP_NUMBER } from '../src/config/contact.js';
import {
  getCompatibleAccessories, getProductById, getProductDetail, getRelatedProducts, resolveProductDetail,
} from '../src/services/productService.js';
import { buildSpecGroups } from '../src/utils/productSpecs.js';
import {
  axisOptionStates, defaultVariant, findVariant, findVariantById, isVariantPurchasable, selectOption, selectionOf, variantLabel,
} from '../src/utils/variants.js';
import { whatsappInquiryHref } from '../src/utils/whatsapp.js';
import { useCartStore } from '../src/store/cartStore.js';
import { useRecentlyViewedStore } from '../src/store/recentlyViewedStore.js';
import { RECENTLY_VIEWED_MAX } from '../src/config/productDetail.js';

const rank = { 'in-stock': 0, 'low-stock': 1, 'out-of-stock': 2 };
const detail = id => resolveProductDetail(sampleProducts.find(item => item.id === id).slug);

/* ---------- Data contract ---------- */

test('every sample product has a complete, consistent variant set', () => {
  for (const item of sampleProducts) {
    const ids = item.variants.map(variant => variant.id);
    assert.equal(new Set(ids).size, ids.length, `${item.id} variant ids are unique`);
    assert.equal(new Set(item.variants.map(variant => variant.sku)).size, ids.length, `${item.id} variant SKUs are unique`);
    const combinations = item.variantAxes.reduce((total, axis) => total * axis.options.length, 1);
    assert.equal(item.variants.length, combinations, `${item.id} has one variant per combination`);
    for (const variant of item.variants) {
      for (const axis of item.variantAxes) assert.ok(axis.options.some(option => option.value === variant.options[axis.key]), `${variant.id} ${axis.key}`);
      assert.equal(variant.currency, 'LKR');
      assert.ok(variant.sku.startsWith(item.sku), `${variant.id} sku extends the product sku`);
      if (variant.compareAt !== null) assert.ok(variant.compareAt > variant.price, `${variant.id} sample promotion is a reduction`);
    }
    // Catalogue fields describe the default variant and the best availability.
    assert.equal(item.price, item.variants[0].price, `${item.id} price`);
    assert.equal(item.price, Math.min(...item.variants.map(variant => variant.price)), `${item.id} default is cheapest`);
    assert.equal(rank[item.availability], Math.min(...item.variants.map(variant => rank[variant.availability])), `${item.id} availability`);
    if (item.availability === 'out-of-stock') assert.ok(item.variants.every(variant => variant.availability === 'out-of-stock'));
  }
  assert.ok(sampleProducts.filter(item => item.variants.length > 1).length >= 20, 'enough multi-variant samples');
  assert.ok(sampleProducts.some(item => item.availability !== 'out-of-stock' && item.variants.some(variant => variant.availability === 'out-of-stock')),
    'some orderable products have an unavailable variant');
  const axes = new Set(sampleProducts.flatMap(item => item.variantAxes.map(axis => axis.key)));
  for (const key of ['colour', 'storage', 'configuration', 'capacity', 'length']) assert.ok(axes.has(key), `samples cover the ${key} axis`);
});

test('nothing unverified is invented: details, warranty and policies stay unknown', () => {
  for (const item of sampleProducts) {
    assert.deepEqual(item.details, {}, `${item.id} details`);
    assert.equal(item.warranty, null, `${item.id} warranty`);
    assert.ok(item.gallery.length >= 1);
    for (const image of item.gallery) {
      if (image.src) assert.ok(image.alt.startsWith('Concept image'), `${item.id} ${image.id}`);
      else assert.match(image.label, /to come/i, `${item.id} placeholder is labelled`);
    }
    assert.ok(item.description.startsWith(item.name), `${item.id} description is built from the record`);
  }
  assert.equal(PURCHASE_POLICIES.delivery, null);
  assert.equal(PURCHASE_POLICIES.warranty, null);
});

/* ---------- Variant selection ---------- */

test('variant lookup, selection and labels', () => {
  const product = detail('s-001');
  const first = defaultVariant(product);
  assert.equal(first.id, product.variants[0].id);
  assert.deepEqual(selectionOf(first), { colour: 'graphite', storage: '256-gb' });
  assert.equal(findVariant(product, { colour: 'silver', storage: '512-gb' }).id, 's-001-silver-512-gb');
  assert.equal(findVariant(product, { colour: 'silver' }), null, 'a partial selection is not a variant');
  assert.equal(findVariantById(product, 'nope'), null);
  assert.equal(variantLabel(product, first), 'Graphite · 256 GB');
  assert.equal(variantLabel(detail('s-012'), detail('s-012').variants[0]), null, 'single-variant products have no option label');

  // Keeps other choices when the combination exists.
  assert.deepEqual(selectOption(product, selectionOf(first), 'storage', '512-gb'), { colour: 'graphite', storage: '512-gb' });
});

test('choosing an option that does not exist with the current choices moves to the closest variant', () => {
  const product = {
    variantAxes: [
      { key: 'colour', options: [{ value: 'black' }, { value: 'white' }] },
      { key: 'size', options: [{ value: 's' }, { value: 'l' }] },
    ],
    variants: [
      { id: 'black-s', options: { colour: 'black', size: 's' }, price: 1, availability: 'in-stock' },
      { id: 'black-l', options: { colour: 'black', size: 'l' }, price: 1, availability: 'out-of-stock' },
      { id: 'white-l', options: { colour: 'white', size: 'l' }, price: 1, availability: 'in-stock' },
    ],
  };
  assert.deepEqual(selectOption(product, { colour: 'black', size: 's' }, 'colour', 'white'), { colour: 'white', size: 'l' });
  const states = axisOptionStates(product, { colour: 'black', size: 's' }, product.variantAxes[0]);
  assert.deepEqual(states.map(state => [state.value, state.selected, state.exists, state.availability]),
    [['black', true, true, 'in-stock'], ['white', false, false, 'in-stock']]);
  const sizes = axisOptionStates(product, { colour: 'black', size: 's' }, product.variantAxes[1]);
  assert.equal(sizes.find(state => state.value === 'l').availability, 'out-of-stock', 'options report the stock of the variant they select');
});

test('purchase is allowed only for priced, orderable variants', () => {
  const product = detail('s-001');
  const out = product.variants.find(variant => variant.availability === 'out-of-stock');
  assert.ok(out, 's-001 has an out-of-stock variant');
  assert.equal(isVariantPurchasable(out), false);
  assert.equal(isVariantPurchasable(product.variants[0]), true);
  assert.equal(isVariantPurchasable({ price: null, availability: 'in-stock' }), false);
  assert.equal(isVariantPurchasable(null), false);
  assert.equal(getProductById('s-001').quickAdd, false, 'products with choices need the product page or quick view');
  assert.equal(getProductById('s-012').quickAdd, true);
});

test('variant prices differ by tier and promotions follow the variant', () => {
  const phone = detail('s-001');
  const base = findVariant(phone, { colour: 'graphite', storage: '256-gb' });
  const upgrade = findVariant(phone, { colour: 'graphite', storage: '512-gb' });
  assert.ok(upgrade.price > base.price, 'larger storage costs more');
  assert.equal(findVariant(phone, { colour: 'silver', storage: '256-gb' }).price, base.price, 'colour does not change the price');
  const promo = detail('s-040');
  assert.ok(promo.variants.every(variant => variant.compareAt > variant.price));
});

/* ---------- Specifications ---------- */

test('specification groups come from configuration and the product data', () => {
  const phone = detail('s-001');
  const base = buildSpecGroups(phone, findVariant(phone, { colour: 'graphite', storage: '256-gb' }));
  const upgrade = buildSpecGroups(phone, findVariant(phone, { colour: 'silver', storage: '512-gb' }));
  const value = (groups, key) => groups.flatMap(group => group.rows).find(row => row.key === key)?.value;
  assert.deepEqual(base.map(group => group.title), SPEC_TEMPLATES.smartphones.map(group => group.title));
  assert.equal(value(base, 'brand'), 'Brand A');
  assert.equal(value(base, 'colour'), 'Graphite');
  assert.equal(value(upgrade, 'colour'), 'Silver');
  assert.equal(value(base, 'storage'), '256 GB');
  assert.equal(value(upgrade, 'storage'), '512 GB', 'variant-specific specifications follow the selection');
  assert.equal(value(base, 'network'), '5G');
  assert.equal(value(base, 'processor'), null, 'unverified details stay null (shown as To be confirmed)');

  // Facet rows that do not apply are hidden; axis rows only appear with the axis.
  const protector = detail('s-012');
  const rows = buildSpecGroups(protector, protector.variants[0]).flatMap(group => group.rows).map(row => row.key);
  assert.ok(!rows.includes('power'), 'no power row for a screen protector');
  assert.ok(!rows.includes('colour'), 'no colour row without a colour choice');
  const cable = detail('s-014');
  assert.equal(value(buildSpecGroups(cable, cable.variants[1]), 'length'), '2 m');
  const ssd = detail('s-009');
  assert.equal(value(buildSpecGroups(ssd, ssd.variants[1]), 'capacity'), '2 TB', 'axis labels beat facet ranges');
  // Sub-category limits.
  const component = detail('s-051');
  assert.ok(!buildSpecGroups(component, component.variants[0]).flatMap(group => group.rows).some(row => row.key === 'processor' && row.label === 'Processor'),
    'a processor listing gets no "Processor: to be confirmed" system row');
});

test('product components never hardcode specification names', () => {
  const dir = new URL('../src/components/product/', import.meta.url);
  const source = readdirSync(dir).map(file => readFileSync(new URL(file, dir), 'utf8')).join('\n');
  const labels = new Set(Object.values(SPEC_TEMPLATES).flatMap(groups => groups.flatMap(group => group.rows.map(row => row.label))));
  labels.delete('Brand');
  for (const label of labels) assert.ok(!source.includes(`'${label}'`) && !source.includes(`>${label}<`), `"${label}" belongs in config`);
});

/* ---------- Service ---------- */

test('detail service resolves slugs and aborts', async () => {
  const product = resolveProductDetail(sampleProducts[0].slug);
  assert.equal(product.id, sampleProducts[0].id);
  assert.equal(product.subcategoryLabel, 'Android phones');
  assert.equal(product.brand, 'Brand A');
  assert.equal(resolveProductDetail('missing'), null);
  assert.equal(await getProductDetail('missing'), null);
  const controller = new AbortController();
  const pending = getProductDetail(sampleProducts[0].slug, { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

test('related products share the category, never include the product itself', () => {
  const product = detail('s-001');
  const related = getRelatedProducts(product);
  assert.equal(related.length, 4);
  assert.ok(related.every(item => item.categorySlug === 'smartphones' && item.id !== product.id));
  assert.equal(related[0].subcategory, product.subcategory, 'same sub-category ranks first');
  assert.ok(related.every(item => item.purchasable), 'orderable products come first');
});

test('compatible accessories follow the configured sources', () => {
  const phone = detail('s-001');
  const accessories = getCompatibleAccessories(phone);
  assert.ok(accessories.length > 0);
  const allowed = ACCESSORY_SOURCES.smartphones;
  for (const item of accessories) {
    assert.ok(allowed.some(source => source.category === item.categorySlug && source.subcategories.includes(item.subcategory)), item.id);
    assert.ok(item.purchasable, `${item.id} can be ordered`);
  }
  assert.equal(new Set(accessories.map(item => item.subcategory)).size, accessories.length, 'one per sub-category');
  assert.deepEqual(getCompatibleAccessories(detail('s-012')), [], 'no sources configured for mobile accessories');
});

/* ---------- Stores ---------- */

test('cart keeps one line per variant', () => {
  const store = useCartStore.getState();
  store.clear();
  store.addItem('s-001', { variantId: 's-001-graphite-256-gb', option: 'Graphite · 256 GB', quantity: 2 });
  store.addItem('s-001', { variantId: 's-001-silver-256-gb', option: 'Silver · 256 GB' });
  store.addItem('s-001', { variantId: 's-001-graphite-256-gb', option: 'Graphite · 256 GB' });
  const lines = useCartStore.getState().items;
  assert.equal(lines.length, 2);
  assert.equal(lines.find(line => line.variantId === 's-001-graphite-256-gb').quantity, 3);
  assert.ok(lines.every(line => !('price' in line)), 'the cart never stores prices');
  store.clear();
});

test('recently viewed: most recent first, no duplicates, capped', () => {
  const store = useRecentlyViewedStore.getState();
  store.clear();
  store.record('s-001');
  store.record('s-002');
  store.record('s-001');
  assert.deepEqual(useRecentlyViewedStore.getState().productIds, ['s-001', 's-002']);
  for (let index = 0; index < RECENTLY_VIEWED_MAX + 5; index += 1) store.record(`x-${index}`);
  assert.equal(useRecentlyViewedStore.getState().productIds.length, RECENTLY_VIEWED_MAX);
  store.record('');
  assert.equal(useRecentlyViewedStore.getState().productIds[0], `x-${RECENTLY_VIEWED_MAX + 4}`);
  store.clear();
});

/* ---------- WhatsApp ---------- */

test('WhatsApp inquiry links need a configured number and carry the product', () => {
  assert.equal(WHATSAPP_NUMBER, null, 'no number is configured in the repository');
  assert.equal(normalizeWhatsAppNumber('+94 (77) 123-4567'), '94771234567');
  assert.equal(normalizeWhatsAppNumber('12'), null);
  assert.equal(normalizeWhatsAppNumber(undefined), null);
  const product = { name: 'Sample phone' };
  assert.equal(whatsappInquiryHref({ number: null, product }), null);
  const href = whatsappInquiryHref({ number: '94771234567', product, variantLabel: 'Graphite · 256 GB', sku: 'SAMPLE-001', url: 'https://example.test/#/products/x' });
  assert.ok(href.startsWith('https://wa.me/94771234567?text='));
  const text = decodeURIComponent(href.split('text=')[1]);
  assert.match(text, /Sample phone \(Graphite · 256 GB\)/);
  assert.match(text, /SKU: SAMPLE-001/);
  assert.match(text, /#\/products\/x/);
});
