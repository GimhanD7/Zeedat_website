/*
 * Storefront navigation structure. PROPOSED taxonomy for the five agreed
 * departments; confirm sub-categories against the real catalogue before launch.
 * This is site structure, not inventory: it makes no stock or price claims.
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
    feature: { eyebrow: 'Smartphones', title: 'Find the phone that fits your day.', image: '/images/phone-hero.png', alt: 'Illustrative graphite smartphones', position: '68% 50%' },
  },
  {
    slug: 'computers', label: 'Computers', icon: 'laptop',
    groups: [
      group('Laptops', ['Everyday laptops', 'Business laptops', 'Gaming laptops', '2-in-1 laptops', 'MacBook']),
      group('Desktops', ['Desktop PCs', 'All-in-one PCs', 'Gaming desktops', 'Mini PCs', 'Workstations']),
      group('Tablets', ['Android tablets', 'iPad', 'Windows tablets']),
      group('PC components', ['Processors', 'Graphics cards', 'Memory (RAM)', 'SSDs & hard drives', 'Motherboards', 'Power supplies', 'Cases & cooling']),
    ],
    feature: { eyebrow: 'Computers', title: 'Laptops, desktops and the parts to build your own.', image: '/images/laptop.png', alt: 'Illustrative graphite laptop', position: '50% 50%' },
  },
  {
    slug: 'mobile-accessories', label: 'Mobile Accessories', icon: 'headphones',
    groups: [
      group('Protection', ['Cases & covers', 'Screen protectors', 'Camera lens protectors']),
      group('Power', ['Chargers & adapters', 'Cables', 'Power banks', 'Wireless chargers', 'Car chargers']),
      group('Audio', ['Wireless earbuds', 'Headphones', 'Neckbands', 'Bluetooth speakers']),
      group('Wearables & more', ['Smartwatches', 'Fitness bands', 'Phone holders & mounts', 'Memory cards', 'Tripods & gimbals']),
    ],
    feature: { eyebrow: 'Mobile accessories', title: 'Protect, power and personalise your phone.', image: '/images/audio.png', alt: 'Illustrative over-ear headphones', position: '50% 50%' },
  },
  {
    slug: 'computer-accessories', label: 'Computer Accessories', icon: 'keyboard',
    groups: [
      group('Input devices', ['Keyboards', 'Mice', 'Keyboard & mouse sets', 'Drawing tablets']),
      group('Displays & video', ['Monitors', 'Webcams', 'Monitor arms & stands', 'Projectors']),
      group('Storage', ['External drives', 'USB flash drives', 'Memory card readers']),
      group('Networking & power', ['Routers & mesh Wi-Fi', 'Wi-Fi adapters', 'USB hubs & docks', 'UPS & surge protection']),
      group('Workspace', ['Laptop bags & sleeves', 'Laptop stands', 'Headsets & microphones', 'Printers & ink']),
    ],
    feature: { eyebrow: 'Computer accessories', title: 'Everything around the screen, sorted.', image: '/images/laptop.png', alt: 'Illustrative graphite laptop', position: '30% 50%' },
  },
  {
    slug: 'gaming', label: 'Gaming', icon: 'gamepad',
    groups: [
      group('Consoles', ['PlayStation', 'Xbox', 'Nintendo Switch', 'Handheld gaming PCs']),
      group('Games', ['PlayStation games', 'Xbox games', 'Nintendo games']),
      group('Console accessories', ['Controllers', 'Gaming headsets', 'Charging stations', 'Racing wheels', 'VR headsets']),
      group('PC gaming', ['Gaming keyboards', 'Gaming mice', 'Mouse pads', 'Gaming monitors', 'Gaming chairs', 'Streaming gear']),
    ],
    feature: { eyebrow: 'Gaming', title: 'Consoles, controllers and a better setup.', image: '/images/gaming.png', alt: 'Illustrative graphite game controller', position: '50% 50%' },
  },
];

/** Plain-text announcement; keep factual. Change `id` to show a new message to people who dismissed the old one. */
export const announcement = {
  id: 'preview-2026-12',
  message: 'Smartphones, computers, accessories and gaming, with optional repair services.',
  link: { label: 'About repairs', route: 'repairs' },
  note: 'Storefront preview',
};

export const accountLinks = [
  { label: 'My orders', route: 'account', section: 'orders' },
  { label: 'Repair requests', route: 'account', section: 'repairs' },
  { label: 'Wishlist', route: 'wishlist' },
  { label: 'Account settings', route: 'account', section: 'settings' },
];

export function findCategory(slug) {
  return navCategories.find(category => category.slug === slug) || null;
}

export function findSubcategory(categorySlug, subSlug) {
  for (const group of findCategory(categorySlug)?.groups || []) {
    const link = group.links.find(item => item.slug === subSlug);
    if (link) return { ...link, group: group.title };
  }
  return null;
}
