import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { homepageContent } from '../src/content/homepage.js';
import { HOMEPAGE_SECTION_TYPES, imageRefs, productRefs, validateHomepageContent } from '../src/utils/homepageContent.js';
import { getHomepageContent } from '../src/services/homepageService.js';
import { getProductsByIds, hasProduct, toCardProduct } from '../src/services/productService.js';
import { getBrands } from '../src/services/brandService.js';
import { subscribeToNewsletter, NEWSLETTER_CONNECTED } from '../src/services/newsletterService.js';
import { SAMPLE_BRANDS, sampleProducts } from '../src/mocks/products.js';
import { emailError } from '../src/utils/email.js';
import { footerColumns, infoPages } from '../src/config/footer.js';
import { describeRoute } from '../src/utils/pageMeta.js';
import { anchorHref, categoryHref, hrefFor, infoHref, productHref, readRoute, searchHref } from '../src/utils/routes.js';
import { findCategory } from '../src/config/navigation.js';

const publicFile = path => new URL(`../public${path}`, import.meta.url);
const clone = value => JSON.parse(JSON.stringify(value));

test('homepage content is valid: ids, types, product references, links, alt text', () => {
  assert.deepEqual(validateHomepageContent(homepageContent, { hasProduct }), []);
});

test('homepage covers the agreed sections in order (footer lives in the layout)', () => {
  assert.deepEqual(homepageContent.sections.map(section => section.type), [
    'hero', 'categoryIndex', 'featuredProducts', 'productRail', 'promoSplit', 'spotlight',
    'collectionTabs', 'accessories', 'brandWall', 'specialOffers', 'careIntro', 'benefits', 'newsletter',
  ]);
  assert.equal(homepageContent.sections.find(section => section.id === 'care')?.type, 'careIntro', '#care anchor is used by the product page');
});

test('every content image exists locally and has an optimised variant', () => {
  const manifest = JSON.parse(readFileSync(new URL('../src/generated/image-variants.json', import.meta.url), 'utf8'));
  for (const path of new Set(imageRefs(homepageContent))) {
    assert.ok(existsSync(publicFile(path)), `missing ${path}`);
    assert.ok(manifest[path]?.variants.length > 0, `no variants for ${path}; run npm run images`);
    for (const variant of manifest[path].variants) assert.ok(existsSync(publicFile(variant.src)), variant.src);
  }
});

test('every registered section type has a component and vice versa', () => {
  const registry = readFileSync(new URL('../src/components/home/registry.js', import.meta.url), 'utf8');
  const keys = [...registry.matchAll(/^\s+(\w+): \w+,$/gm)].map(match => match[1]);
  assert.deepEqual([...keys].sort(), [...HOMEPAGE_SECTION_TYPES].sort());
});

test('content never carries prices, stock or unconfirmed commitments', () => {
  const text = JSON.stringify(homepageContent).toLowerCase();
  for (const phrase of ['free delivery', 'next day', 'same day', 'lowest price', 'best price', 'guarantee', '% off', 'in stock', 'warranty included']) {
    assert.ok(!text.includes(phrase), `content claims "${phrase}"`);
  }
  assert.ok(!/(?:rs\.?|lkr|\$|usd)\s?\d/i.test(text), 'content contains a price');
  const offers = homepageContent.sections.find(section => section.type === 'specialOffers');
  assert.deepEqual(offers.props.offers, [], 'no offers until confirmed');
});

test('validator rejects broken CMS documents', () => {
  const broken = clone(homepageContent);
  broken.sections[1].id = broken.sections[0].id;
  broken.sections[2].type = 'carousel';
  broken.sections[3].props.products.push('does-not-exist');
  broken.sections[4].props.panels[0].link.link = { route: 'category', slug: 'toys' };
  broken.sections[2].props.link.link = { route: 'anchor', id: 'nowhere' };
  broken.sections[5].props.price = 999;
  broken.sections[0].props.image.alt = '';
  broken.sections[6].enabled = 'yes';
  const errors = validateHomepageContent(broken, { hasProduct }).join('\n');
  for (const expected of ['duplicate id', 'unknown type "carousel"', 'unknown product "does-not-exist"', 'link does not resolve (#/shop/toys)',
    'anchor "#nowhere"', '"price" belongs in the catalogue', 'image needs alt text', 'enabled must be true or false']) {
    assert.ok(errors.includes(expected), `expected "${expected}" in:\n${errors}`);
  }
  assert.deepEqual(validateHomepageContent({}), ['content.sections must be an array']);
  assert.deepEqual(productRefs({ tabs: [{ products: ['a'] }], offers: [{ product: 'b' }] }), ['a', 'b']);
});

test('homepage service returns enabled sections only and honours abort', async () => {
  const content = await getHomepageContent();
  assert.equal(content.sections.length, homepageContent.sections.filter(section => section.enabled).length);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(getHomepageContent({ signal: controller.signal }), error => error.name === 'AbortError');
});

test('sample products are flagged as samples, use placeholder brands and stay in real categories', () => {
  assert.equal(new Set(sampleProducts.map(item => item.id)).size, sampleProducts.length);
  const placeholderBrands = new Set(SAMPLE_BRANDS.map(brand => brand.slug));
  for (const item of sampleProducts) {
    assert.equal(item.isSample, true, item.id);
    assert.ok(placeholderBrands.has(item.brand), `${item.id} uses a placeholder brand`);
    if (item.compareAt !== null) assert.ok(item.compareAt > item.price, `${item.id} sample promotion must be a real reduction`);
    assert.ok(findCategory(item.category), item.id);
    if (item.image) assert.ok(item.alt.startsWith('Concept image'), `${item.id} alt should identify concept imagery`);
  }
  for (const brand of SAMPLE_BRANDS) assert.match(brand.name, /^Brand [A-Z]$/);
});

test('product service resolves ids in order, skips unknown ids and builds card shapes', () => {
  const cards = getProductsByIds(['s-017', 'missing', 's-001']);
  assert.deepEqual(cards.map(card => card.id), ['s-017', 's-001']);
  assert.equal(cards[0].category, 'Audio Devices');
  assert.equal(cards[0].categorySlug, 'audio-devices');
  assert.equal(cards[0].brand, 'Brand G', 'brand slug resolves to a display name');
  assert.equal(cards[0].detailHref, productHref(cards[0].slug), 'every sample product has a detail page');
  assert.equal(cards[0].href, cards[0].detailHref);
  assert.equal(cards[0].currency, 'LKR');
  assert.deepEqual(cards[0].badges, []);
  assert.equal(toCardProduct({ ...sampleProducts[0], slug: null }).href, categoryHref('smartphones', 'android-phones'), 'records without a slug fall back to their sub-category');
  assert.deepEqual(getProductsByIds(['s-001'], { badges: [{ label: 'Offer' }] })[0].badges, [{ label: 'Offer' }]);
  assert.equal(getBrands({ limit: 3 }).length, 3);
  assert.ok(getBrands().every(brand => readRoute(brand.href).type === 'brand'));
});

test('newsletter: email validation and a mock that stores nothing', async () => {
  for (const bad of ['', '   ', 'name', 'name@', '@example.com', 'name@example', 'na me@example.com', 'a@b..com', `${'x'.repeat(250)}@example.com`]) {
    assert.ok(emailError(bad), `accepted "${bad}"`);
  }
  for (const good of ['name@example.com', ' first.last+tag@sub.example.co.uk ']) assert.equal(emailError(good), null, good);
  assert.equal(NEWSLETTER_CONNECTED, false);
  await assert.rejects(subscribeToNewsletter('nope'), error => error.code === 'invalid_email');
  assert.deepEqual(await subscribeToNewsletter('name@example.com'), { status: 'not-connected' });
});

test('info routes round-trip and describe every footer information page', () => {
  for (const page of infoPages) {
    const route = readRoute(infoHref(page.slug));
    assert.deepEqual(route, { type: 'info', slug: page.slug });
    const meta = describeRoute(route);
    assert.equal(meta.title, page.title);
  }
  assert.equal(describeRoute(readRoute('#/info/shipping-rates')), null);
  for (const hash of ['#/info', '#/info/a/b']) assert.equal(readRoute(hash).type, 'not-found', hash);
});

test('hrefFor resolves CMS link objects for every route kind', () => {
  assert.equal(hrefFor({ route: 'category', slug: 'gaming', sub: 'controllers' }), '#/shop/gaming/controllers');
  assert.equal(hrefFor({ route: 'info', slug: 'faq' }), '#/info/faq');
  assert.equal(hrefFor({ route: 'anchor', id: 'care' }), '#care');
  assert.equal(hrefFor({ route: 'search', query: 'usb c' }), searchHref('usb c'));
  assert.equal(hrefFor({ route: 'product', slug: 'phone' }), productHref('phone'));
  assert.deepEqual(readRoute(anchorHref('care')), { type: 'home' }, 'anchors stay on the homepage');
});

test('every footer link resolves to a real destination', () => {
  const anchors = new Set(homepageContent.sections.map(section => section.id));
  for (const column of footerColumns) {
    assert.ok(column.links.length > 0, column.title);
    for (const item of column.links) {
      const route = readRoute(hrefFor(item.link));
      if (item.link.route === 'anchor') assert.ok(anchors.has(item.link.id), item.label);
      else assert.ok(describeRoute(route), `${item.label} -> ${hrefFor(item.link)}`);
    }
  }
});

test('homepage features no sample promotions (offers appear only when confirmed)', () => {
  const ids = productRefs(homepageContent);
  assert.ok(ids.length > 10, 'homepage product references found');
  for (const id of ids) {
    assert.equal(getProductsByIds([id])[0].compareAt, null, `${id} is on the homepage and must not show a discount`);
  }
});
