/*
 * PLACEHOLDER BRAND LIST for navigation and search development. It does not
 * state which brands ZEEDAT stocks; replace with the confirmed list from the
 * catalogue API. Names are shown as plain text, never as trademark logos.
 */
import { slugify } from '../utils/slug.js';

const names = ['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'vivo', 'realme', 'Google', 'OnePlus', 'Huawei', 'Nokia', 'HP', 'Dell', 'Lenovo', 'ASUS', 'Acer', 'MSI', 'Logitech', 'Razer', 'Corsair', 'HyperX', 'JBL', 'Sony', 'Anker', 'Baseus', 'UGREEN', 'SanDisk', 'Kingston', 'TP-Link', 'PlayStation', 'Xbox', 'Nintendo'];

export const sampleBrands = names
  .map(name => ({ name, slug: slugify(name) }))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
