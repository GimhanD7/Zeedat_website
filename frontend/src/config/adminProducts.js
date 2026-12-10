/*
 * Product management settings (Module 12). The specification fields come from
 * SPEC_TEMPLATES (config/productDetail.js) and the filter options from
 * specFilters (config/catalogue.js), so the admin form, the product page and
 * the shop filters can't drift apart. This file adds what only staff need:
 * which fields a category must fill in before publishing, and the choices in
 * the stock, warranty and image tools. PROPOSED: confirm with the owner.
 */

export const PRODUCT_STATUSES = [
  { value: 'draft', label: 'Draft', description: 'Only staff can see it.' },
  { value: 'published', label: 'Published', description: 'Shown in the store.' },
  { value: 'archived', label: 'Archived', description: 'Kept for records, hidden from the store.' },
];
export const productStatusLabel = value => PRODUCT_STATUSES.find(item => item.value === value)?.label || value;

const SYSTEMS = ['desktop-pcs', 'all-in-one-pcs', 'gaming-desktops', 'mini-pcs', 'workstations'];
const DRIVES = ['external-drives', 'internal-ssds', 'hard-drives', 'usb-flash-drives', 'memory-cards'];
const WIFI = ['routers-mesh-wi-fi', 'range-extenders', 'wi-fi-adapters'];
const FEATURE_PHONES = ['basic-feature-phones'];

/**
 * Specifications a product needs before it can be published, by category
 * template. `only` / `except` narrow a requirement to sub-categories. Drafts
 * can be saved without them.
 */
export const REQUIRED_SPECS = {
  smartphones: [
    { key: 'screen' }, { key: 'displayType', except: FEATURE_PHONES }, { key: 'processor', except: FEATURE_PHONES },
    { key: 'ram', except: FEATURE_PHONES }, { key: 'storage', except: FEATURE_PHONES }, { key: 'battery' },
  ],
  laptops: [{ key: 'processor' }, { key: 'ram' }, { key: 'graphics' }, { key: 'storage' }, { key: 'os' }, { key: 'screen' }],
  'desktop-computers': [
    { key: 'form', only: SYSTEMS }, { key: 'processor', only: SYSTEMS }, { key: 'ram', only: SYSTEMS }, { key: 'graphics', only: SYSTEMS },
    { key: 'storage', only: SYSTEMS }, { key: 'os', only: SYSTEMS }, { key: 'compatibility', except: SYSTEMS },
  ],
  'mobile-accessories': [{ key: 'compatibility' }, { key: 'connector', only: ['chargers-adapters', 'cables', 'power-banks', 'wireless-chargers', 'car-chargers'] }, { key: 'power', only: ['chargers-adapters', 'wireless-chargers', 'car-chargers'] }],
  'computer-accessories': [{ key: 'connection', only: ['keyboards', 'mice', 'keyboard-mouse-sets', 'webcams', 'usb-hubs-docks'] }],
  'gaming-accessories': [{ key: 'platform' }],
  'audio-devices': [{ key: 'connection' }],
  'storage-networking': [{ key: 'capacity', only: DRIVES }, { key: 'interface', only: DRIVES.filter(slug => slug !== 'memory-cards') }, { key: 'wifi', only: WIFI }],
};

export const MAX_AXES = 3;
export const MAX_VARIANTS = 60;
export const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,39}$/;

export const WARRANTY_TYPES = [
  { value: 'unset', label: 'To be confirmed', description: 'The store says the warranty is to be confirmed.' },
  { value: 'none', label: 'No warranty', description: 'State clearly that the product is sold without one.' },
  { value: 'period', label: 'Warranty period', description: 'Enter the length and who provides it.' },
];
export const WARRANTY_PROVIDERS = [
  { value: 'manufacturer', label: 'Manufacturer' },
  { value: 'distributor', label: 'Distributor' },
  { value: 'store', label: 'Store' },
];

/** Technical limits for the image field. The server must check the real file again. */
export const PRODUCT_IMAGE_LIMITS = {
  maxFiles: 8,
  maxBytes: 5 * 1024 * 1024,
  types: { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' },
};

export const ADJUSTMENT_MODES = [
  { value: 'add', label: 'Add stock' },
  { value: 'remove', label: 'Remove stock' },
  { value: 'set', label: 'Set to a counted number' },
];
export const TRANSFER_MODE = { value: 'transfer', label: 'Move between branches' };
export const ADJUSTMENT_REASONS = [
  { value: 'delivery', label: 'Supplier delivery', modes: ['add'] },
  { value: 'return', label: 'Customer return', modes: ['add'] },
  { value: 'damaged', label: 'Damaged or faulty', modes: ['remove'] },
  { value: 'lost', label: 'Lost or stolen', modes: ['remove'] },
  { value: 'sold-in-store', label: 'Sold in store', modes: ['remove'] },
  { value: 'count', label: 'Stock count', modes: ['set'] },
  { value: 'transfer', label: 'Branch transfer', modes: ['transfer'] },
  { value: 'correction', label: 'Correction of a mistake', modes: ['add', 'remove', 'set'] },
];
const SYSTEM_REASONS = { order: 'Online order', 'order-cancelled': 'Cancelled order returned to stock' };
export const reasonLabel = value => (SYSTEM_REASONS[value] || ADJUSTMENT_REASONS.find(item => item.value === value)?.label || value);

export const STOCK_STATES = [
  { value: 'in', label: 'In stock' },
  { value: 'low', label: 'Low' },
  { value: 'out', label: 'Out of stock' },
];

export const IMPORT_LIMITS = { maxBytes: 2 * 1024 * 1024, maxRows: 1000 };
/** One row per SKU. `stock` is exported for reference and ignored on import. */
export const CSV_COLUMNS = ['sku', 'product_name', 'option', 'category', 'subcategory', 'brand', 'status', 'regular_price', 'promo_price', 'low_stock_level', 'stock'];
