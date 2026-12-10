import { create } from 'zustand';
import { SAMPLE_MODE } from '../config/dataSource.js';
import { sampleProducts } from '../mocks/products.js';

/*
 * Catalogue records the site has seen, by id, in memory only. Every API answer
 * with products adds to it, so cards, the cart and saved lists read one copy.
 *   record     a product as the API sends it (brand and category as slugs)
 *   null       the server doesn't list this product
 *   undefined  not asked yet (services/productService.js ensureProducts)
 */
export const useProductStore = create(set => ({
  records: SAMPLE_MODE ? Object.fromEntries(sampleProducts.map(item => [item.id, item])) : {},
  put: records => set(state => ({ records: { ...state.records, ...records } })),
}));
