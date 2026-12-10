/*
 * Product details page configuration (Module 05). PROPOSED: confirm the
 * specification rows and accessory pairings with the owner and the real
 * catalogue. Components never list specifications themselves; they render
 * the groups this file describes with values from the product data.
 *
 * Specification row sources:
 * - 'brand':  the product's brand name.
 * - 'facet':  a catalogue filter value (config/catalogue.js specFilters), read
 *             from the selected variant first, then the product. Hidden when
 *             the product has no value (the row does not apply to it).
 * - 'axis':   the selected option of a variant axis (colour, length ...).
 *             Hidden when the product has no such axis.
 * - 'detail': a free value from product.details. Shown as "To be confirmed"
 *             when null, so missing data is visible, never invented.
 * `only` / `except` limit a row to (or exclude it from) sub-categories.
 */

/** Variant axes a product may offer. Order here is display order. */
export const VARIANT_AXES = [
  { key: 'colour', label: 'Colour' },
  { key: 'storage', label: 'Storage' },
  { key: 'configuration', label: 'Memory and storage' },
  { key: 'capacity', label: 'Capacity' },
  { key: 'length', label: 'Length' },
];

export const variantAxisLabel = key => VARIANT_AXES.find(axis => axis.key === key)?.label || key;

const general = { title: 'General', rows: [
  { key: 'brand', label: 'Brand', source: 'brand' },
  { key: 'model', label: 'Model number', source: 'detail' },
  { key: 'colour', label: 'Colour', source: 'axis' },
] };
const inTheBox = { title: 'In the box', rows: [{ key: 'inTheBox', label: 'Package contents', source: 'detail' }] };

const DESKTOP_SYSTEMS = ['desktop-pcs', 'all-in-one-pcs', 'gaming-desktops', 'mini-pcs', 'workstations'];
const DRIVES = ['external-drives', 'internal-ssds', 'hard-drives', 'usb-flash-drives', 'memory-cards'];
const NETWORK = ['routers-mesh-wi-fi', 'range-extenders', 'network-switches'];
const WIRELESS_AUDIO = ['wireless-earbuds', 'over-ear-headphones', 'neckbands', 'bluetooth-speakers', 'party-speakers', 'soundbars'];

export const SPEC_TEMPLATES = {
  smartphones: [
    general,
    { title: 'Display', rows: [
      { key: 'screen', label: 'Screen size', source: 'facet' },
      { key: 'displayType', label: 'Display type', source: 'detail', except: ['basic-feature-phones'] },
    ] },
    { title: 'Performance', rows: [
      { key: 'processor', label: 'Processor', source: 'detail' },
      { key: 'ram', label: 'Memory (RAM)', source: 'facet' },
      { key: 'storage', label: 'Storage', source: 'facet' },
    ] },
    { title: 'Camera', rows: [
      { key: 'rearCamera', label: 'Rear camera', source: 'detail' },
      { key: 'frontCamera', label: 'Front camera', source: 'detail', except: ['basic-feature-phones'] },
    ] },
    { title: 'Battery and charging', rows: [
      { key: 'battery', label: 'Battery capacity', source: 'detail' },
      { key: 'charging', label: 'Charging', source: 'detail' },
    ] },
    { title: 'Connectivity', rows: [
      { key: 'network', label: 'Network', source: 'facet' },
      { key: 'sim', label: 'SIM', source: 'detail' },
    ] },
    { title: 'Software', rows: [{ key: 'os', label: 'Operating system', source: 'detail', except: ['basic-feature-phones'] }] },
    inTheBox,
  ],
  laptops: [
    general,
    { title: 'Display', rows: [
      { key: 'screen', label: 'Screen size', source: 'facet' },
      { key: 'resolution', label: 'Resolution', source: 'detail' },
    ] },
    { title: 'Performance', rows: [
      { key: 'processor', label: 'Processor', source: 'detail' },
      { key: 'ram', label: 'Memory (RAM)', source: 'facet' },
      { key: 'storage', label: 'Storage', source: 'facet' },
      { key: 'graphics', label: 'Graphics', source: 'facet' },
    ] },
    { title: 'Software', rows: [{ key: 'os', label: 'Operating system', source: 'facet' }] },
    { title: 'Design and battery', rows: [
      { key: 'weight', label: 'Weight', source: 'detail' },
      { key: 'battery', label: 'Battery', source: 'detail' },
    ] },
    { title: 'Connectivity', rows: [
      { key: 'ports', label: 'Ports', source: 'detail' },
      { key: 'wireless', label: 'Wireless', source: 'detail' },
    ] },
    inTheBox,
  ],
  'desktop-computers': [
    general,
    { title: 'System', rows: [
      { key: 'form', label: 'Form factor', source: 'facet' },
      { key: 'processor', label: 'Processor', source: 'detail', only: DESKTOP_SYSTEMS },
      { key: 'ram', label: 'Memory (RAM)', source: 'facet' },
      { key: 'storage', label: 'Storage', source: 'facet' },
      { key: 'graphics', label: 'Graphics', source: 'facet' },
      { key: 'os', label: 'Operating system', source: 'detail', only: DESKTOP_SYSTEMS },
    ] },
    { title: 'Compatibility', rows: [
      { key: 'compatibility', label: 'Compatible with', source: 'detail', except: DESKTOP_SYSTEMS },
      { key: 'ports', label: 'Ports', source: 'detail', only: DESKTOP_SYSTEMS },
    ] },
    inTheBox,
  ],
  'mobile-accessories': [
    general,
    { title: 'Connection and power', rows: [
      { key: 'connector', label: 'Connector', source: 'facet' },
      { key: 'power', label: 'Power output', source: 'facet' },
      { key: 'length', label: 'Cable length', source: 'axis' },
    ] },
    { title: 'Compatibility', rows: [{ key: 'compatibility', label: 'Works with', source: 'detail' }] },
    inTheBox,
  ],
  'computer-accessories': [
    general,
    { title: 'Connection', rows: [
      { key: 'connection', label: 'Connection', source: 'facet' },
      { key: 'compatibility', label: 'Works with', source: 'facet' },
    ] },
    { title: 'Design', rows: [{ key: 'dimensions', label: 'Dimensions', source: 'detail' }] },
    inTheBox,
  ],
  'gaming-accessories': [
    general,
    { title: 'Compatibility', rows: [
      { key: 'platform', label: 'Platform', source: 'facet' },
      { key: 'connection', label: 'Connection', source: 'facet' },
      { key: 'compatibility', label: 'Compatible devices', source: 'detail' },
    ] },
    inTheBox,
  ],
  'audio-devices': [
    general,
    { title: 'Sound and connection', rows: [
      { key: 'connection', label: 'Connection', source: 'facet' },
      { key: 'noise', label: 'Noise control', source: 'facet' },
      { key: 'water', label: 'Water resistance', source: 'facet' },
      { key: 'batteryLife', label: 'Battery life', source: 'detail', only: WIRELESS_AUDIO },
    ] },
    inTheBox,
  ],
  'storage-networking': [
    general,
    { title: 'Storage', rows: [
      { key: 'capacity', label: 'Capacity', source: 'facet' },
      { key: 'interface', label: 'Interface', source: 'facet' },
      { key: 'speed', label: 'Read and write speed', source: 'detail', only: DRIVES },
    ] },
    { title: 'Networking', rows: [
      { key: 'wifi', label: 'Wi-Fi standard', source: 'facet' },
      { key: 'ports', label: 'Ports', source: 'detail', only: NETWORK },
    ] },
    inTheBox,
  ],
};

/**
 * Where "Compatible accessories" come from, per product category, in priority
 * order. Categories without an entry show no accessories section.
 */
export const ACCESSORY_SOURCES = {
  smartphones: [
    { category: 'mobile-accessories', subcategories: ['cases-covers', 'screen-protectors', 'chargers-adapters', 'power-banks', 'cables'] },
    { category: 'audio-devices', subcategories: ['wireless-earbuds'] },
  ],
  laptops: [
    { category: 'computer-accessories', subcategories: ['mice', 'usb-hubs-docks', 'laptop-stands', 'keyboard-mouse-sets', 'monitors'] },
    { category: 'storage-networking', subcategories: ['external-drives'] },
  ],
  'desktop-computers': [
    { category: 'computer-accessories', subcategories: ['monitors', 'keyboard-mouse-sets', 'keyboards', 'webcams', 'ups-surge-protection'] },
    { category: 'storage-networking', subcategories: ['internal-ssds', 'hard-drives'] },
  ],
  'gaming-accessories': [
    { category: 'gaming-accessories', subcategories: ['charging-stations', 'mouse-pads', 'gaming-headsets'] },
  ],
  'audio-devices': [
    { category: 'mobile-accessories', subcategories: ['chargers-adapters', 'cables', 'power-banks'] },
  ],
};

export const RAIL_LIMIT = 4;
export const RECENTLY_VIEWED_MAX = 12;

/**
 * Delivery and warranty: no policy is confirmed yet, so both stay null and the
 * page links to the information pages that say "to be confirmed". Fill these
 * (or load them from the API) only with owner-approved wording.
 */
export const PURCHASE_POLICIES = {
  delivery: null,
  warranty: null,
  deliveryInfoSlug: 'delivery',
  warrantyInfoSlug: 'warranty',
  returnsInfoSlug: 'returns',
};
