/*
 * SAMPLE PRODUCT CATALOGUE for UI development (catalogue pages, homepage
 * rails, header search). Nothing here describes ZEEDAT's real range:
 *
 * - Names are generic product types, never real models.
 * - Brands are placeholders ("Brand A" ...), not the brands ZEEDAT stocks.
 * - Prices are SAMPLE values in LKR so sorting and price filters can be
 *   tested; availability and popularity are sample values too.
 * - Every item carries `isSample: true`; the UI labels sample prices.
 * - Images are the four concept renders where they fit; everything else
 *   shows a labelled placeholder.
 *
 * Shape (API-ready, see docs/catalogue.md and docs/product-details.md): { id,
 * slug, sku, name, category, subcategory, tags[], brand, price, compareAt,
 * currency, availability, popularity, releasedAt, specs{}, image, alt,
 * keywords, isSample } plus variantAxes[], variants[], gallery[], description,
 * highlights[], details{} and warranty added by mocks/productDetails.js.
 * Read only through services/productService.js, services/catalogueService.js
 * and services/searchService.js.
 */
import { slugify } from '../utils/slug.js';
import { withSampleDetails } from './productDetails.js';

export const SAMPLE_BRANDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map(letter => ({ slug: `brand-${letter.toLowerCase()}`, name: `Brand ${letter}` }));

const IMAGES = {
  phone: { image: '/images/phone-hero.png', alt: 'Concept image: graphite smartphones' },
  laptop: { image: '/images/laptop.png', alt: 'Concept image: graphite laptop' },
  audio: { image: '/images/audio.png', alt: 'Concept image: black over-ear headphones' },
  gaming: { image: '/images/gaming.png', alt: 'Concept image: graphite game controller' },
};

const STOCK = { in: 'in-stock', low: 'low-stock', out: 'out-of-stock' };
const colours = (...values) => [{ name: 'Colour', values }];

function product(id, name, category, subcategory, { brand, price, stock = 'in', pop, date, specs = {}, tags = [], img = null, kw = '', options = [] }) {
  return {
    id,
    slug: slugify(name),
    sku: `SAMPLE-${id.slice(2)}`,
    name,
    category,
    subcategory,
    tags,
    brand: `brand-${brand}`,
    price,
    compareAt: null,
    currency: 'LKR',
    availability: STOCK[stock],
    popularity: pop,
    releasedAt: date,
    specs,
    options,
    image: img ? IMAGES[img].image : null,
    alt: img ? IMAGES[img].alt : '',
    keywords: kw,
    isSample: true,
  };
}

const baseProducts = [
  // Smartphones
  product('s-001', 'Android smartphone, 6.7-inch display', 'smartphones', 'android-phones', { brand: 'a', price: 129990, pop: 96, date: '2026-09-18', img: 'phone', kw: 'phone mobile 5g', tags: ['5g-phones', 'mid-range'], options: colours('Graphite', 'Silver'), specs: { storage: '256-gb', ram: '8-gb', network: '5g', screen: '6-7-inch-and-larger' } }),
  product('s-002', 'Compact Android smartphone, 6.1-inch', 'smartphones', 'compact-phones', { brand: 'b', price: 84990, pop: 71, date: '2026-05-02', kw: 'phone small mobile', tags: ['android-phones', 'mid-range'], specs: { storage: '128-gb', ram: '8-gb', network: '5g', screen: 'under-6-3-inch' } }),
  product('s-003', 'Foldable smartphone', 'smartphones', 'foldable-phones', { brand: 'a', price: 389990, stock: 'low', pop: 64, date: '2026-11-08', kw: 'phone flip fold', tags: ['flagship', '5g-phones'], specs: { storage: '512-gb', ram: '12-gb', network: '5g', screen: '6-7-inch-and-larger' } }),
  product('s-004', 'Rugged smartphone, water resistant', 'smartphones', 'rugged-phones', { brand: 'c', price: 69990, pop: 38, date: '2025-11-20', kw: 'phone tough outdoor', tags: ['long-battery-life'], specs: { storage: '128-gb', ram: '6-gb', network: '4g', screen: '6-3-to-6-6-inch' } }),
  product('s-031', 'Mid-range Android smartphone', 'smartphones', 'android-phones', { brand: 'b', price: 54990, pop: 89, date: '2026-07-11', kw: 'phone mobile value', tags: ['mid-range'], options: colours('Black', 'Blue', 'Green'), specs: { storage: '128-gb', ram: '6-gb', network: '4g', screen: '6-3-to-6-6-inch' } }),
  product('s-032', '5G smartphone with triple camera', 'smartphones', 'android-phones', { brand: 'd', price: 99990, pop: 83, date: '2026-11-21', kw: 'phone mobile camera', tags: ['5g-phones', 'camera-focused-phones'], specs: { storage: '256-gb', ram: '8-gb', network: '5g', screen: '6-7-inch-and-larger' } }),
  product('s-033', 'Camera-focused smartphone', 'smartphones', 'camera-focused-phones', { brand: 'a', price: 214990, stock: 'low', pop: 77, date: '2026-08-29', kw: 'phone photography zoom', tags: ['android-phones', 'flagship', '5g-phones'], specs: { storage: '256-gb', ram: '12-gb', network: '5g', screen: '6-7-inch-and-larger' } }),
  product('s-034', 'Long battery life smartphone', 'smartphones', 'long-battery-life', { brand: 'c', price: 44990, pop: 81, date: '2026-03-15', kw: 'phone battery mah', tags: ['android-phones', 'entry-level'], specs: { storage: '128-gb', ram: '4-gb', network: '4g', screen: '6-7-inch-and-larger' } }),
  product('s-037', 'Entry-level Android smartphone', 'smartphones', 'android-phones', { brand: 'd', price: 29990, pop: 74, date: '2025-12-04', kw: 'phone budget mobile', tags: ['entry-level'], specs: { storage: '64-gb', ram: '4-gb', network: '4g', screen: '6-3-to-6-6-inch' } }),
  product('s-038', 'Gaming smartphone with cooling fan', 'smartphones', 'gaming-phones', { brand: 'e', price: 249990, stock: 'out', pop: 58, date: '2026-06-19', kw: 'phone games high refresh', tags: ['android-phones', 'flagship', '5g-phones'], specs: { storage: '512-gb', ram: '12-gb', network: '5g', screen: '6-7-inch-and-larger' } }),
  product('s-039', 'Basic feature phone with long standby', 'smartphones', 'basic-feature-phones', { brand: 'c', price: 7990, pop: 42, date: '2025-09-30', kw: 'keypad phone simple', tags: ['entry-level', 'long-battery-life'], specs: { network: '4g', screen: 'under-6-3-inch' } }),
  product('s-040', 'Flagship Android smartphone', 'smartphones', 'android-phones', { brand: 'b', price: 329990, pop: 69, date: '2026-10-03', kw: 'phone premium mobile', tags: ['flagship', '5g-phones', 'camera-focused-phones'], options: colours('Black', 'Titanium'), specs: { storage: '512-gb', ram: '12-gb', network: '5g', screen: '6-3-to-6-6-inch' } }),

  // Laptops
  product('s-005', 'Everyday laptop, 15.6-inch', 'laptops', 'everyday-laptops', { brand: 'e', price: 169990, pop: 93, date: '2026-08-08', img: 'laptop', kw: 'notebook computer', tags: ['15-to-16-inch'], specs: { ram: '8-gb', storage: '512-gb', screen: '15-to-16-inch', graphics: 'integrated-graphics', os: 'windows' } }),
  product('s-006', 'Gaming laptop, 16-inch', 'laptops', 'gaming-laptops', { brand: 'f', price: 449990, stock: 'low', pop: 79, date: '2026-10-22', kw: 'notebook rtx computer', tags: ['15-to-16-inch'], specs: { ram: '16-gb', storage: '1-tb', screen: '15-to-16-inch', graphics: 'dedicated-graphics', os: 'windows' } }),
  product('s-007', '2-in-1 touchscreen laptop', 'laptops', '2-in-1-laptops', { brand: 'e', price: 214990, pop: 61, date: '2026-04-17', kw: 'convertible notebook tablet', tags: ['13-to-14-inch', 'thin-light-laptops'], specs: { ram: '16-gb', storage: '512-gb', screen: '13-to-14-inch', graphics: 'integrated-graphics', os: 'windows' } }),
  product('s-036', 'Business laptop, 14-inch', 'laptops', 'business-laptops', { brand: 'g', price: 264990, pop: 72, date: '2026-11-12', kw: 'notebook work office', tags: ['13-to-14-inch', 'thin-light-laptops'], specs: { ram: '16-gb', storage: '512-gb', screen: '13-to-14-inch', graphics: 'integrated-graphics', os: 'windows' } }),
  product('s-041', 'Chromebook, 14-inch', 'laptops', 'everyday-laptops', { brand: 'g', price: 89990, pop: 55, date: '2025-10-09', kw: 'notebook school student', tags: ['13-to-14-inch'], specs: { ram: '8-gb', storage: '256-gb', screen: '13-to-14-inch', graphics: 'integrated-graphics', os: 'chromeos' } }),
  product('s-042', 'Thin and light laptop, 13-inch', 'laptops', 'thin-light-laptops', { brand: 'h', price: 309990, pop: 84, date: '2026-09-25', kw: 'ultrabook portable notebook', tags: ['13-to-14-inch'], options: colours('Silver', 'Midnight'), specs: { ram: '16-gb', storage: '512-gb', screen: '13-to-14-inch', graphics: 'integrated-graphics', os: 'macos' } }),
  product('s-043', 'Creator laptop with colour-accurate display', 'laptops', 'creator-laptops', { brand: 'f', price: 529990, stock: 'out', pop: 47, date: '2026-07-30', kw: 'notebook design video editing', tags: ['15-to-16-inch'], specs: { ram: '32-gb', storage: '1-tb', screen: '15-to-16-inch', graphics: 'dedicated-graphics', os: 'windows' } }),
  product('s-044', 'Large-screen laptop, 17.3-inch', 'laptops', 'everyday-laptops', { brand: 'e', price: 234990, pop: 39, date: '2025-12-15', kw: 'notebook big screen', tags: ['17-inch-and-larger'], specs: { ram: '16-gb', storage: '1-tb', screen: '17-inch-and-larger', graphics: 'integrated-graphics', os: 'windows' } }),
  product('s-045', 'Entry gaming laptop, 15.6-inch', 'laptops', 'gaming-laptops', { brand: 'f', price: 299990, pop: 87, date: '2026-05-21', kw: 'notebook games', tags: ['15-to-16-inch'], specs: { ram: '16-gb', storage: '512-gb', screen: '15-to-16-inch', graphics: 'dedicated-graphics', os: 'windows' } }),
  product('s-046', 'Business laptop, 15.6-inch', 'laptops', 'business-laptops', { brand: 'g', price: 199990, stock: 'low', pop: 52, date: '2026-02-13', kw: 'notebook work office', tags: ['15-to-16-inch'], specs: { ram: '8-gb', storage: '512-gb', screen: '15-to-16-inch', graphics: 'integrated-graphics', os: 'windows' } }),

  // Desktop computers
  product('s-008', 'All-in-one desktop PC, 24-inch', 'desktop-computers', 'all-in-one-pcs', { brand: 'e', price: 239990, pop: 66, date: '2026-06-06', kw: 'computer aio', specs: { form: 'all-in-one', ram: '16-gb', storage: '512-gb', graphics: 'integrated-graphics' } }),
  product('s-047', 'Desktop tower PC for home and office', 'desktop-computers', 'desktop-pcs', { brand: 'g', price: 154990, pop: 71, date: '2026-03-27', kw: 'computer pc tower', specs: { form: 'tower', ram: '8-gb', storage: '512-gb', graphics: 'integrated-graphics' } }),
  product('s-048', 'Gaming desktop PC', 'desktop-computers', 'gaming-desktops', { brand: 'f', price: 479990, stock: 'low', pop: 82, date: '2026-10-30', kw: 'computer pc rgb games', specs: { form: 'tower', ram: '32-gb', storage: '1-tb', graphics: 'dedicated-graphics' } }),
  product('s-049', 'Mini PC, compact desktop', 'desktop-computers', 'mini-pcs', { brand: 'h', price: 119990, pop: 59, date: '2026-08-19', kw: 'small computer nuc', specs: { form: 'mini-pc', ram: '16-gb', storage: '512-gb', graphics: 'integrated-graphics' } }),
  product('s-050', 'Workstation tower', 'desktop-computers', 'workstations', { brand: 'g', price: 689990, stock: 'out', pop: 28, date: '2026-01-22', kw: 'computer professional cad', specs: { form: 'tower', ram: '32-gb', storage: '1-tb', graphics: 'dedicated-graphics' } }),
  product('s-051', 'Desktop processor, 8-core', 'desktop-computers', 'processors', { brand: 'd', price: 89990, pop: 63, date: '2026-04-04', kw: 'cpu chip', specs: { form: 'component' } }),
  product('s-052', 'Graphics card, 12 GB', 'desktop-computers', 'graphics-cards', { brand: 'f', price: 219990, stock: 'low', pop: 76, date: '2026-09-09', kw: 'gpu video card', specs: { form: 'component', graphics: 'dedicated-graphics' } }),
  product('s-053', 'Desktop memory kit, 2 x 16 GB', 'desktop-computers', 'memory-ram', { brand: 'h', price: 32990, pop: 68, date: '2026-02-26', kw: 'ram ddr5 memory', specs: { form: 'component', ram: '32-gb' } }),
  product('s-054', 'Mid-tower PC case with airflow front', 'desktop-computers', 'cases-cooling', { brand: 'c', price: 24990, pop: 44, date: '2025-11-03', kw: 'chassis cabinet', specs: { form: 'component' } }),

  // Mobile accessories
  product('s-011', 'Clear protective phone case', 'mobile-accessories', 'cases-covers', { brand: 'a', price: 2990, pop: 88, date: '2026-06-14', kw: 'cover bumper', specs: { connector: 'universal' } }),
  product('s-012', 'Tempered glass screen protector', 'mobile-accessories', 'screen-protectors', { brand: 'b', price: 1990, pop: 91, date: '2026-01-09', kw: 'glass guard', specs: { connector: 'universal' } }),
  product('s-013', 'USB-C fast charger, 65 W', 'mobile-accessories', 'chargers-adapters', { brand: 'c', price: 8990, pop: 85, date: '2026-07-07', kw: 'adapter power plug type-c', specs: { connector: 'usb-c', power: 'over-45-w' } }),
  product('s-014', 'USB-C to USB-C cable', 'mobile-accessories', 'cables', { brand: 'c', price: 1790, pop: 80, date: '2025-10-18', kw: 'type-c charging data', specs: { connector: 'usb-c' } }),
  product('s-015', 'Power bank, 20,000 mAh', 'mobile-accessories', 'power-banks', { brand: 'd', price: 9490, stock: 'low', pop: 86, date: '2026-11-15', kw: 'portable battery', specs: { connector: 'usb-c', power: '21-to-45-w' } }),
  product('s-018', 'Smartwatch with heart-rate sensor', 'mobile-accessories', 'smartwatches', { brand: 'a', price: 34990, pop: 73, date: '2026-11-26', kw: 'watch fitness wearable', options: colours('Black', 'Sand'), specs: { connector: 'wireless-charging' } }),
  product('s-055', 'Wireless charging pad, 15 W', 'mobile-accessories', 'wireless-chargers', { brand: 'b', price: 5990, pop: 57, date: '2026-03-03', kw: 'qi charger pad', specs: { connector: 'wireless-charging', power: 'up-to-20-w' } }),
  product('s-056', 'Dual-port car charger, 30 W', 'mobile-accessories', 'car-chargers', { brand: 'd', price: 3490, pop: 49, date: '2025-12-22', kw: 'vehicle adapter', specs: { connector: 'usb-c', power: '21-to-45-w' } }),
  product('s-057', 'Lightning to USB-C cable', 'mobile-accessories', 'cables', { brand: 'c', price: 2490, stock: 'out', pop: 45, date: '2025-09-12', kw: 'charging data', specs: { connector: 'lightning' } }),
  product('s-058', 'Fitness band with sleep tracking', 'mobile-accessories', 'fitness-bands', { brand: 'e', price: 12990, pop: 62, date: '2026-05-28', kw: 'tracker wearable steps', specs: { connector: 'wireless-charging' } }),
  product('s-059', 'Magnetic car phone mount', 'mobile-accessories', 'phone-holders-mounts', { brand: 'h', price: 3990, pop: 53, date: '2026-02-05', kw: 'holder vent dashboard', specs: { connector: 'universal' } }),
  product('s-060', 'USB-C wall charger, 20 W', 'mobile-accessories', 'chargers-adapters', { brand: 'b', price: 3990, pop: 90, date: '2026-08-01', kw: 'adapter power plug type-c', specs: { connector: 'usb-c', power: 'up-to-20-w' } }),

  // Computer accessories
  product('s-019', 'Wireless keyboard and mouse set', 'computer-accessories', 'keyboard-mouse-sets', { brand: 'g', price: 11990, pop: 78, date: '2026-04-23', kw: 'combo bluetooth', specs: { connection: 'wireless', compatibility: 'windows-and-macos' } }),
  product('s-020', 'Ergonomic wireless mouse', 'computer-accessories', 'mice', { brand: 'g', price: 8490, pop: 74, date: '2026-06-30', kw: 'mouse bluetooth', specs: { connection: 'bluetooth', compatibility: 'windows-and-macos' } }),
  product('s-021', '27-inch QHD monitor', 'computer-accessories', 'monitors', { brand: 'e', price: 94990, stock: 'low', pop: 84, date: '2026-09-14', kw: 'display screen 1440p', specs: { connection: 'wired', compatibility: 'windows-and-macos' } }),
  product('s-022', '1080p webcam with microphone', 'computer-accessories', 'webcams', { brand: 'h', price: 14990, pop: 60, date: '2025-11-27', kw: 'camera video call', specs: { connection: 'wired', compatibility: 'windows-and-macos' } }),
  product('s-023', 'USB-C docking station', 'computer-accessories', 'usb-hubs-docks', { brand: 'c', price: 32990, pop: 67, date: '2026-11-19', kw: 'hub dock type-c hdmi', specs: { connection: 'wired', compatibility: 'windows-and-macos' } }),
  product('s-061', 'Full-size wired keyboard', 'computer-accessories', 'keyboards', { brand: 'g', price: 4990, pop: 58, date: '2025-10-28', kw: 'keyboard usb', specs: { connection: 'wired', compatibility: 'windows' } }),
  product('s-062', 'Slim Bluetooth keyboard', 'computer-accessories', 'keyboards', { brand: 'h', price: 13990, pop: 64, date: '2026-07-24', kw: 'keyboard wireless', specs: { connection: 'bluetooth', compatibility: 'macos' } }),
  product('s-063', '24-inch Full HD monitor', 'computer-accessories', 'monitors', { brand: 'e', price: 42990, pop: 81, date: '2026-01-31', kw: 'display screen 1080p', specs: { connection: 'wired', compatibility: 'windows-and-macos' } }),
  product('s-064', 'Adjustable aluminium laptop stand', 'computer-accessories', 'laptop-stands', { brand: 'd', price: 7990, pop: 55, date: '2026-05-16', kw: 'riser desk', specs: { compatibility: 'windows-and-macos' } }),
  product('s-065', 'Line-interactive UPS, 650 VA', 'computer-accessories', 'ups-surge-protection', { brand: 'c', price: 21990, stock: 'out', pop: 50, date: '2025-12-09', kw: 'backup power battery', specs: { connection: 'wired', compatibility: 'windows' } }),
  product('s-066', 'Graphics drawing tablet, medium', 'computer-accessories', 'drawing-tablets', { brand: 'f', price: 27990, pop: 36, date: '2026-03-21', kw: 'pen tablet design', specs: { connection: 'wired', compatibility: 'windows-and-macos' } }),

  // Gaming accessories
  product('s-025', 'Wireless game controller', 'gaming-accessories', 'controllers', { brand: 'f', price: 18990, pop: 95, date: '2026-10-10', img: 'gaming', kw: 'gamepad joystick', options: colours('Graphite', 'White'), specs: { platform: 'multi-platform', connection: 'wireless' } }),
  product('s-026', 'Gaming headset with microphone', 'gaming-accessories', 'gaming-headsets', { brand: 'f', price: 15990, pop: 82, date: '2026-07-19', kw: 'headphones audio mic', specs: { platform: 'multi-platform', connection: 'wired' } }),
  product('s-027', 'Mechanical gaming keyboard', 'gaming-accessories', 'gaming-keyboards', { brand: 'e', price: 22990, stock: 'low', pop: 77, date: '2026-08-27', kw: 'rgb switches', specs: { platform: 'pc', connection: 'wired' } }),
  product('s-028', 'Lightweight gaming mouse', 'gaming-accessories', 'gaming-mice', { brand: 'e', price: 12990, pop: 80, date: '2026-05-09', kw: 'mouse esports', specs: { platform: 'pc', connection: 'wireless' } }),
  product('s-029', 'Controller charging station', 'gaming-accessories', 'charging-stations', { brand: 'd', price: 6990, pop: 51, date: '2026-01-17', kw: 'dock charger gamepad', specs: { platform: 'console', connection: 'wired' } }),
  product('s-030', '144 Hz gaming monitor, 27-inch', 'gaming-accessories', 'gaming-monitors', { brand: 'e', price: 109990, pop: 75, date: '2026-11-24', kw: 'display screen high refresh', specs: { platform: 'pc', connection: 'wired' } }),
  product('s-035', 'Extended gaming mouse pad', 'gaming-accessories', 'mouse-pads', { brand: 'd', price: 4490, pop: 70, date: '2026-04-11', kw: 'desk mat', specs: { platform: 'pc' } }),
  product('s-067', 'Racing wheel and pedal set', 'gaming-accessories', 'racing-wheels', { brand: 'f', price: 74990, stock: 'out', pop: 34, date: '2025-12-01', kw: 'steering driving sim', specs: { platform: 'multi-platform', connection: 'wired' } }),
  product('s-068', 'Wireless gaming headset', 'gaming-accessories', 'gaming-headsets', { brand: 'h', price: 29990, pop: 68, date: '2026-09-03', kw: 'headphones audio mic', specs: { platform: 'console', connection: 'wireless' } }),
  product('s-069', 'Mobile game controller', 'gaming-accessories', 'controllers', { brand: 'd', price: 13990, pop: 56, date: '2026-06-24', kw: 'phone gamepad', specs: { platform: 'mobile', connection: 'bluetooth' } }),
  product('s-070', 'USB streaming microphone', 'gaming-accessories', 'streaming-gear', { brand: 'h', price: 19990, pop: 60, date: '2026-02-18', kw: 'mic podcast stream', specs: { platform: 'pc', connection: 'wired' } }),

  // Audio devices
  product('s-016', 'Wireless earbuds with noise cancellation', 'audio-devices', 'wireless-earbuds', { brand: 'a', price: 27990, pop: 92, date: '2026-11-05', kw: 'bluetooth anc audio', options: colours('Black', 'White'), specs: { connection: 'bluetooth', noise: 'active-noise-cancellation', water: 'splash-resistant' } }),
  product('s-017', 'Over-ear wireless headphones', 'audio-devices', 'over-ear-headphones', { brand: 'g', price: 49990, pop: 88, date: '2026-08-15', img: 'audio', kw: 'bluetooth audio anc headphones', specs: { connection: 'bluetooth', noise: 'active-noise-cancellation', water: 'not-rated' } }),
  product('s-071', 'Everyday wireless earbuds', 'audio-devices', 'wireless-earbuds', { brand: 'b', price: 9990, pop: 85, date: '2026-03-08', kw: 'bluetooth audio', specs: { connection: 'bluetooth', noise: 'passive-isolation', water: 'splash-resistant' } }),
  product('s-072', 'Bluetooth neckband earphones', 'audio-devices', 'neckbands', { brand: 'c', price: 5990, pop: 63, date: '2025-11-14', kw: 'sports audio', specs: { connection: 'bluetooth', noise: 'passive-isolation', water: 'splash-resistant' } }),
  product('s-073', 'Wired earphones with microphone', 'audio-devices', 'wired-earphones', { brand: 'c', price: 1990, pop: 59, date: '2025-09-25', kw: '3.5mm usb-c audio', specs: { connection: 'wired', noise: 'passive-isolation', water: 'not-rated' } }),
  product('s-074', 'Portable Bluetooth speaker', 'audio-devices', 'bluetooth-speakers', { brand: 'd', price: 17990, pop: 83, date: '2026-07-02', kw: 'speaker outdoor', specs: { connection: 'bluetooth', water: 'splash-resistant' } }),
  product('s-075', '2.1 soundbar with wireless subwoofer', 'audio-devices', 'soundbars', { brand: 'g', price: 89990, stock: 'low', pop: 48, date: '2026-10-17', kw: 'tv home theatre', specs: { connection: 'wireless', water: 'not-rated' } }),
  product('s-076', 'Party speaker with lights', 'audio-devices', 'party-speakers', { brand: 'f', price: 64990, stock: 'out', pop: 41, date: '2026-04-29', kw: 'speaker loud karaoke', specs: { connection: 'bluetooth', water: 'not-rated' } }),
  product('s-077', 'USB condenser microphone', 'audio-devices', 'microphones', { brand: 'h', price: 16990, pop: 46, date: '2026-01-26', kw: 'mic recording podcast', specs: { connection: 'wired', water: 'not-rated' } }),
  product('s-078', 'Wired studio headphones', 'audio-devices', 'over-ear-headphones', { brand: 'g', price: 24990, pop: 54, date: '2026-05-31', kw: 'monitor headphones studio', specs: { connection: 'wired', noise: 'passive-isolation', water: 'not-rated' } }),

  // Storage & networking
  product('s-009', 'Portable SSD', 'storage-networking', 'external-drives', { brand: 'd', price: 32990, pop: 87, date: '2026-09-21', kw: 'external solid state usb', specs: { capacity: '1-tb', interface: 'usb-c' } }),
  product('s-010', 'NVMe SSD', 'storage-networking', 'internal-ssds', { brand: 'h', price: 27990, pop: 90, date: '2026-06-11', kw: 'storage solid state m.2', specs: { capacity: '1-tb', interface: 'nvme' } }),
  product('s-024', 'Dual-band Wi-Fi router', 'storage-networking', 'routers-mesh-wi-fi', { brand: 'b', price: 15990, pop: 79, date: '2026-02-08', kw: 'wifi internet network', specs: { interface: 'ethernet', wifi: 'wi-fi-6' } }),
  product('s-079', 'Portable hard drive, 2 TB', 'storage-networking', 'external-drives', { brand: 'd', price: 24990, pop: 76, date: '2025-12-18', kw: 'external hdd usb backup', specs: { capacity: '2-tb-and-above', interface: 'usb-a' } }),
  product('s-080', '2.5-inch SATA SSD', 'storage-networking', 'internal-ssds', { brand: 'h', price: 13990, pop: 66, date: '2025-10-02', kw: 'solid state upgrade', specs: { capacity: '512-gb', interface: 'sata' } }),
  product('s-081', 'Internal hard drive, 4 TB', 'storage-networking', 'hard-drives', { brand: 'd', price: 34990, stock: 'low', pop: 43, date: '2026-03-12', kw: 'hdd desktop nas', specs: { capacity: '2-tb-and-above', interface: 'sata' } }),
  product('s-082', 'USB flash drive', 'storage-networking', 'usb-flash-drives', { brand: 'b', price: 3490, pop: 82, date: '2026-05-05', kw: 'pen drive thumb', specs: { capacity: 'up-to-128-gb', interface: 'usb-a' } }),
  product('s-083', 'microSD memory card', 'storage-networking', 'memory-cards', { brand: 'b', price: 7990, pop: 78, date: '2026-07-27', kw: 'sd card phone camera', specs: { capacity: '256-gb' } }),
  product('s-084', 'Mesh Wi-Fi system, 3-pack', 'storage-networking', 'routers-mesh-wi-fi', { brand: 'a', price: 69990, stock: 'out', pop: 52, date: '2026-10-26', kw: 'wifi whole home network', specs: { interface: 'ethernet', wifi: 'wi-fi-6e' } }),
  product('s-085', 'Wi-Fi range extender', 'storage-networking', 'range-extenders', { brand: 'b', price: 8990, pop: 61, date: '2026-01-13', kw: 'repeater booster', specs: { wifi: 'wi-fi-5' } }),
  product('s-086', '8-port gigabit network switch', 'storage-networking', 'network-switches', { brand: 'a', price: 9990, pop: 40, date: '2025-11-07', kw: 'ethernet lan hub', specs: { interface: 'ethernet' } }),
  product('s-087', 'Tri-band Wi-Fi 7 router', 'storage-networking', 'routers-mesh-wi-fi', { brand: 'a', price: 109990, pop: 58, date: '2026-11-29', kw: 'wifi internet network fast', specs: { interface: 'ethernet', wifi: 'wi-fi-7' } }),
];

const brandName = slug => SAMPLE_BRANDS.find(brand => brand.slug === slug)?.name || slug;

/** Catalogue records with sample variants, gallery and description (see mocks/productDetails.js). */
export const sampleProducts = baseProducts.map(item => withSampleDetails(item, brandName(item.brand)));
