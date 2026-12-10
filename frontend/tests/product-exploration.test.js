// Product detail routes (Module 05). The legacy concept-product tests were
// replaced when the product page moved to the sample catalogue.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleProducts } from '../src/mocks/products.js';
import { productHref, readProductRoute } from '../src/utils/productRoute.js';

test('every sample product has a unique, refreshable detail route', () => {
  assert.equal(new Set(sampleProducts.map(item => item.slug)).size, sampleProducts.length, 'slugs are unique');
  for (const product of sampleProducts) {
    assert.deepEqual(readProductRoute(productHref(product.slug)), { type: 'product', slug: product.slug, variant: null });
  }
  const variant = sampleProducts[0].variants[1].id;
  assert.deepEqual(readProductRoute(productHref(sampleProducts[0].slug, { variant })), { type: 'product', slug: sampleProducts[0].slug, variant });
});

test('home anchors remain separate from detail routes; invalid paths fail safely', () => {
  for (const hash of ['', '#', '#collection', '#care', '#search-products']) {
    assert.deepEqual(readProductRoute(hash), { type: 'home' });
  }
  for (const hash of ['#/products/', '#/products/%ZZ', '#/products/phone/extra', '#/unknown']) {
    assert.deepEqual(readProductRoute(hash), { type: 'not-found' });
  }
  assert.equal(readProductRoute('#/products/missing').slug, 'missing');
});
