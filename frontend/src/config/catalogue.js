/*
 * Catalogue configuration: sorting, availability states, page size and the
 * category-specific specification filters. Filter options are PROPOSED facets
 * for the sample catalogue; the catalogue API should return the same shape
 * ({ key, label, options: [{ value, label }] }) once real product data exists.
 */
import { slugify } from '../utils/slug.js';
import { templateOf } from './navigation.js';

const options = (...labels) => labels.map(label => ({ value: slugify(label), label }));

export const PAGE_SIZE = 12;
export const CURRENCY = 'LKR';

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];
export const DEFAULT_SORT = 'popular';

export const VIEW_MODES = ['grid', 'list'];
export const DEFAULT_VIEW = 'grid';

/** `purchasable: false` states cannot be added to the cart. */
export const AVAILABILITY = [
  { value: 'in-stock', label: 'In stock', purchasable: true },
  { value: 'low-stock', label: 'Low stock', purchasable: true },
  { value: 'out-of-stock', label: 'Out of stock', purchasable: false },
];

const storage = { key: 'storage', label: 'Storage', options: options('64 GB', '128 GB', '256 GB', '512 GB', '1 TB') };
const ram = { key: 'ram', label: 'Memory (RAM)', suffix: 'RAM', options: options('4 GB', '6 GB', '8 GB', '12 GB', '16 GB', '32 GB') };
const connection = { key: 'connection', label: 'Connection', options: options('Wired', 'Wireless', 'Bluetooth') };
const graphics = { key: 'graphics', label: 'Graphics', options: options('Integrated graphics', 'Dedicated graphics') };

/**
 * Specification filters per category slug. Keys must not collide with the
 * reserved query parameters (see RESERVED_PARAMS in utils/catalogueQuery.js).
 * `suffix` is appended when a value is shown on its own (e.g. "8 GB RAM").
 */
export const specFilters = {
  smartphones: [
    storage,
    ram,
    { key: 'network', label: 'Network', options: options('4G', '5G') },
    { key: 'screen', label: 'Screen size', options: options('Under 6.3 inch', '6.3 to 6.6 inch', '6.7 inch and larger') },
  ],
  laptops: [
    { ...ram, options: options('8 GB', '16 GB', '32 GB') },
    { ...storage, options: options('256 GB', '512 GB', '1 TB') },
    { key: 'screen', label: 'Screen size', options: options('13 to 14 inch', '15 to 16 inch', '17 inch and larger') },
    graphics,
    { key: 'os', label: 'Operating system', options: options('Windows', 'macOS', 'ChromeOS') },
  ],
  'desktop-computers': [
    { key: 'form', label: 'Form factor', options: options('Tower', 'All-in-one', 'Mini PC', 'Component') },
    { ...ram, options: options('8 GB', '16 GB', '32 GB') },
    { ...storage, options: options('256 GB', '512 GB', '1 TB') },
    graphics,
  ],
  'mobile-accessories': [
    { key: 'connector', label: 'Connector', options: options('USB-C', 'Lightning', 'Wireless charging', 'Universal') },
    { key: 'power', label: 'Power output', options: options('Up to 20 W', '21 to 45 W', 'Over 45 W') },
  ],
  'computer-accessories': [
    connection,
    { key: 'compatibility', label: 'Works with', options: options('Windows', 'macOS', 'Windows and macOS') },
  ],
  'gaming-accessories': [
    { key: 'platform', label: 'Platform', options: options('PC', 'Console', 'Mobile', 'Multi-platform') },
    connection,
  ],
  'audio-devices': [
    connection,
    { key: 'noise', label: 'Noise control', options: options('Active noise cancellation', 'Passive isolation') },
    { key: 'water', label: 'Water resistance', options: options('Splash resistant', 'Not rated') },
  ],
  'storage-networking': [
    { key: 'capacity', label: 'Capacity', options: options('Up to 128 GB', '256 GB', '512 GB', '1 TB', '2 TB and above') },
    { key: 'interface', label: 'Interface', options: options('USB-C', 'USB-A', 'SATA', 'NVMe', 'Ethernet') },
    { key: 'wifi', label: 'Wi-Fi standard', options: options('Wi-Fi 5', 'Wi-Fi 6', 'Wi-Fi 6E', 'Wi-Fi 7') },
  ],
};

export function getSpecFilters(categorySlug) {
  return categorySlug ? specFilters[templateOf(categorySlug)] || [] : [];
}

/** Human label for a product spec value, e.g. ('smartphones', 'ram', '8-gb') -> '8 GB RAM'. */
export function specValueLabel(categorySlug, key, value, { withSuffix = false } = {}) {
  const filter = getSpecFilters(categorySlug).find(item => item.key === key);
  const option = filter?.options.find(item => item.value === value);
  if (!option) return null;
  return withSuffix && filter.suffix ? `${option.label} ${filter.suffix}` : option.label;
}

export const availabilityLabel = value => AVAILABILITY.find(item => item.value === value)?.label || null;
export const isPurchasableAvailability = value => Boolean(AVAILABILITY.find(item => item.value === value)?.purchasable);
