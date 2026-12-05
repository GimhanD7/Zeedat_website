import test from 'node:test';
import assert from 'node:assert/strict';
import { products, filterProducts } from '../src/services/catalog.js';
import { getProductDetails } from '../src/services/productDetails.js';
import { productHref, readProductRoute } from '../src/utils/productRoute.js';

test('every catalog product has a unique, refreshable detail route', () => {
  assert.equal(new Set(products.map(item => item.id)).size, products.length);
  for (const product of products) {
    assert.deepEqual(readProductRoute(productHref(product.id)), { type: 'product', id: product.id });
  }
});

test('home anchors remain separate from detail routes; invalid paths fail safely', () => {
  for (const hash of ['', '#', '#collection', '#care', '#search-products']) {
    assert.deepEqual(readProductRoute(hash), { type: 'home' });
  }
  for (const hash of ['#/products/', '#/products/%ZZ', '#/products/phone/extra', '#/unknown']) {
    assert.deepEqual(readProductRoute(hash), { type: 'not-found' });
  }
  assert.equal(readProductRoute('#/products/missing').id, 'missing');
});

test('unverified product facts remain unknown across all categories', () => {
  for (const product of products) {
    const detail = getProductDetails(product);
    assert.equal(detail.price, null);
    assert.equal(detail.availability, null);
    assert.ok(detail.specifications.length > 0);
    assert.ok(detail.specifications.every(spec => spec.value === null));
  }
});

test('catalog filtering combines search and category without changing the source', () => {
  assert.equal(filterProducts(products, 'Audio', ' BLACK ').length, 1);
  assert.equal(filterProducts(products, 'Computers', 'headphone').length, 0);
  assert.equal(filterProducts(products, 'All tech', 'not-a-product').length, 0);
  assert.equal(filterProducts(products, 'All tech', '').length, products.length);
});
