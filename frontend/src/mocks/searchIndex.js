/*
 * SAMPLE SEARCH INDEX for header suggestion development only. Generic product
 * types, no brands, models, prices or stock. Replaced by the catalogue search
 * API in the catalogue module; only services/searchService.js imports this.
 */
const product = (id, name, category, subcategory, keywords = '', image = null) => ({ id, name, category, subcategory, keywords, image });

export const sampleSearchProducts = [
  product('s-001', 'Android smartphone, 6.7-inch display', 'smartphones', 'android-phones', 'phone mobile 5g', '/images/phone-hero.png'),
  product('s-002', 'Compact Android smartphone, 6.1-inch', 'smartphones', 'compact-phones', 'phone small mobile', '/images/phone-hero.png'),
  product('s-003', 'Foldable smartphone', 'smartphones', 'foldable-phones', 'phone flip fold'),
  product('s-004', 'Rugged smartphone, water resistant', 'smartphones', 'rugged-phones', 'phone tough outdoor'),
  product('s-005', 'Everyday laptop, 15.6-inch', 'computers', 'everyday-laptops', 'notebook computer', '/images/laptop.png'),
  product('s-006', 'Gaming laptop, 16-inch', 'computers', 'gaming-laptops', 'notebook rtx computer', '/images/laptop.png'),
  product('s-007', '2-in-1 touchscreen laptop', 'computers', '2-in-1-laptops', 'convertible notebook tablet'),
  product('s-008', 'All-in-one desktop PC, 24-inch', 'computers', 'all-in-one-pcs', 'computer aio'),
  product('s-009', 'Android tablet, 11-inch', 'computers', 'android-tablets', 'tab'),
  product('s-010', 'NVMe SSD, 1 TB', 'computers', 'ssds-hard-drives', 'storage solid state m.2'),
  product('s-011', 'Clear protective phone case', 'mobile-accessories', 'cases-covers', 'cover bumper'),
  product('s-012', 'Tempered glass screen protector', 'mobile-accessories', 'screen-protectors', 'glass guard'),
  product('s-013', 'USB-C fast charger, 65 W', 'mobile-accessories', 'chargers-adapters', 'adapter power plug type-c'),
  product('s-014', 'USB-C to USB-C cable, 1 m', 'mobile-accessories', 'cables', 'type-c charging data'),
  product('s-015', 'Power bank, 20,000 mAh', 'mobile-accessories', 'power-banks', 'portable battery'),
  product('s-016', 'Wireless earbuds with noise cancellation', 'mobile-accessories', 'wireless-earbuds', 'bluetooth anc audio'),
  product('s-017', 'Over-ear wireless headphones', 'mobile-accessories', 'headphones', 'bluetooth audio anc', '/images/audio.png'),
  product('s-018', 'Smartwatch with heart-rate sensor', 'mobile-accessories', 'smartwatches', 'watch fitness wearable'),
  product('s-019', 'Wireless keyboard and mouse set', 'computer-accessories', 'keyboard-mouse-sets', 'combo bluetooth'),
  product('s-020', 'Ergonomic wireless mouse', 'computer-accessories', 'mice', 'mouse bluetooth'),
  product('s-021', '27-inch QHD monitor', 'computer-accessories', 'monitors', 'display screen 1440p'),
  product('s-022', '1080p webcam with microphone', 'computer-accessories', 'webcams', 'camera video call'),
  product('s-023', 'USB-C docking station', 'computer-accessories', 'usb-hubs-docks', 'hub dock type-c hdmi'),
  product('s-024', 'Dual-band Wi-Fi router', 'computer-accessories', 'routers-mesh-wi-fi', 'wifi internet network'),
  product('s-025', 'Wireless game controller', 'gaming', 'controllers', 'gamepad joystick', '/images/gaming.png'),
  product('s-026', 'Gaming headset with microphone', 'gaming', 'gaming-headsets', 'headphones audio mic'),
  product('s-027', 'Mechanical gaming keyboard', 'gaming', 'gaming-keyboards', 'rgb switches'),
  product('s-028', 'Lightweight gaming mouse', 'gaming', 'gaming-mice', 'mouse esports'),
  product('s-029', 'Controller charging station', 'gaming', 'charging-stations', 'dock charger gamepad'),
  product('s-030', '144 Hz gaming monitor, 27-inch', 'gaming', 'gaming-monitors', 'display screen high refresh'),
];
