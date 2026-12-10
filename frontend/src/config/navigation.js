/*
 * Storefront taxonomy: the eight catalogue categories agreed for Module 04,
 * used by the mega menu, mobile menu, search, footer and catalogue pages.
 * Sub-category groups are PROPOSED; confirm them against the real catalogue
 * before launch. This is site structure, not inventory: it makes no stock or
 * price claims. A category without a concept image shows a type-only panel.
 */
import { slugify } from '../utils/slug.js';

const group = (title, labels) => ({ title, links: labels.map(label => ({ label, slug: slugify(label) })) });

export const navCategories = [
  {
    slug: 'smartphones', label: 'Smartphones', icon: 'smartphone',
    groups: [
      group('Phones', ['Android phones', 'iPhone', 'Foldable phones', 'Rugged phones', 'Basic & feature phones']),
      group('Shop by need', ['Camera-focused phones', 'Gaming phones', 'Long battery life', 'Compact phones', '5G phones']),
      group('Shop by budget', ['Entry level', 'Mid-range', 'Flagship']),
    ],
    feature: { eyebrow: 'Smartphones', title: 'Find the phone that fits your day.', image: '/images/phone-hero.png', position: '68% 50%' },
  },
  {
    slug: 'laptops', label: 'Laptops', icon: 'laptop',
    groups: [
      group('By use', ['Everyday laptops', 'Business laptops', 'Gaming laptops', 'Creator laptops']),
      group('By design', ['2-in-1 laptops', 'Thin & light laptops', 'MacBook']),
      group('By screen size', ['13 to 14 inch', '15 to 16 inch', '17 inch and larger']),
    ],
    feature: { eyebrow: 'Laptops', title: 'A workspace that goes where you do.', image: '/images/laptop.png', position: '50% 50%' },
  },
  {
    slug: 'desktop-computers', label: 'Desktop Computers', icon: 'monitor',
    groups: [
      group('Desktops', ['Desktop PCs', 'All-in-one PCs', 'Gaming desktops', 'Mini PCs', 'Workstations']),
      group('PC components', ['Processors', 'Graphics cards', 'Memory (RAM)', 'Motherboards', 'Power supplies', 'Cases & cooling']),
      group('Software', ['Operating systems', 'Office software', 'Security software']),
    ],
    feature: { eyebrow: 'Desktop computers', title: 'Desktops, all-in-ones and the parts to build your own.' },
  },
  {
    slug: 'mobile-accessories', label: 'Mobile Accessories', icon: 'plug',
    groups: [
      group('Protection', ['Cases & covers', 'Screen protectors', 'Camera lens protectors']),
      group('Power', ['Chargers & adapters', 'Cables', 'Power banks', 'Wireless chargers', 'Car chargers']),
      group('Wearables & more', ['Smartwatches', 'Fitness bands', 'Phone holders & mounts', 'Tripods & gimbals']),
    ],
    feature: { eyebrow: 'Mobile accessories', title: 'Protect, power and personalise your phone.' },
  },
  {
    slug: 'computer-accessories', label: 'Computer Accessories', icon: 'keyboard',
    groups: [
      group('Input devices', ['Keyboards', 'Mice', 'Keyboard & mouse sets', 'Drawing tablets']),
      group('Displays & video', ['Monitors', 'Webcams', 'Monitor arms & stands', 'Projectors']),
      group('Workspace', ['USB hubs & docks', 'Laptop bags & sleeves', 'Laptop stands', 'UPS & surge protection', 'Printers & ink']),
    ],
    feature: { eyebrow: 'Computer accessories', title: 'Everything around the screen, sorted.', image: '/images/laptop.png', position: '30% 50%' },
  },
  {
    slug: 'gaming-accessories', label: 'Gaming Accessories', icon: 'gamepad',
    groups: [
      group('Console accessories', ['Controllers', 'Charging stations', 'Racing wheels', 'VR headsets']),
      group('PC gaming', ['Gaming keyboards', 'Gaming mice', 'Mouse pads', 'Gaming monitors', 'Gaming chairs']),
      group('Audio & streaming', ['Gaming headsets', 'Streaming gear']),
    ],
    feature: { eyebrow: 'Gaming accessories', title: 'Controllers, headsets and a better setup.', image: '/images/gaming.png', position: '50% 50%' },
  },
  {
    slug: 'audio-devices', label: 'Audio Devices', icon: 'headphones',
    groups: [
      group('Headphones', ['Wireless earbuds', 'Over-ear headphones', 'Neckbands', 'Wired earphones']),
      group('Speakers', ['Bluetooth speakers', 'Soundbars', 'Party speakers']),
      group('Recording', ['Microphones', 'Audio interfaces']),
    ],
    feature: { eyebrow: 'Audio devices', title: 'Sound for the commute, the desk and the room.', image: '/images/audio.png', position: '50% 50%' },
  },
  {
    slug: 'storage-networking', label: 'Storage & Networking', icon: 'router',
    groups: [
      group('Storage', ['External drives', 'Internal SSDs', 'Hard drives', 'USB flash drives', 'Memory cards']),
      group('Networking', ['Routers & mesh Wi-Fi', 'Range extenders', 'Network switches', 'Wi-Fi adapters']),
      group('Cables & accessories', ['Network cables', 'Card readers']),
    ],
    feature: { eyebrow: 'Storage & networking', title: 'Room for your files and a faster connection.' },
  },
];

/** Plain-text announcement; keep factual. Change `id` to show a new message to people who dismissed the old one. */
export const announcement = {
  id: 'preview-2026-12',
  message: 'Smartphones, computers, accessories and gaming, with optional repair services.',
  link: { label: 'About repairs', route: 'repairs' },
  note: '',
};

export const accountLinks = [
  { label: 'My orders', route: 'account', section: 'orders' },
  { label: 'Repair requests', route: 'account', section: 'repairs' },
  { label: 'Wishlist', route: 'wishlist' },
  { label: 'Account settings', route: 'account', section: 'profile' },
];

export function findCategory(slug) {
  return navCategories.find(category => category.slug === slug) || null;
}

/** Which specification set a category uses. Staff choose it for categories they add; by default it is the category's own. */
export const templateOf = slug => findCategory(slug)?.template || slug;

const designed = new Map(navCategories.map(category => [category.slug, category]));
/**
 * Puts the published categories (GET /site) in place of the list above, in the
 * same array. Icons and panel pictures stay with the design; a category added
 * by staff gets a plain icon and panel.
 */
export function applyCategories(categories) {
  navCategories.splice(0, navCategories.length, ...categories.map(({ slug, label, template, groups }) => ({
    icon: 'package', feature: { eyebrow: label, title: label }, ...designed.get(slug), slug, label, template, groups,
  })));
}

export function findSubcategory(categorySlug, subSlug) {
  for (const group of findCategory(categorySlug)?.groups || []) {
    const link = group.links.find(item => item.slug === subSlug);
    if (link) return { ...link, group: group.title };
  }
  return null;
}
