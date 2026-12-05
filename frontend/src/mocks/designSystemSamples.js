/*
 * ILLUSTRATIVE SAMPLE DATA for the development-only design system showcase.
 * Not catalogue data: names are generic, images are concept renders, and
 * commercial fields stay null. Never import this file from production pages.
 */
export const sampleProducts = [
  { id: 'sample-phone', name: 'Concept smartphone, graphite', category: 'Smartphones', href: '#product-cards', image: '/images/phone-hero.png', alt: 'Illustrative graphite smartphones', price: null, currency: null, badges: [{ label: 'Sample', variant: 'neutral' }] },
  { id: 'sample-laptop', name: 'Concept laptop, carbon', category: 'Computers', href: '#product-cards', image: '/images/laptop.png', alt: 'Illustrative graphite laptop', price: null, currency: null, badges: [{ label: 'New', variant: 'accent' }] },
  { id: 'sample-audio', name: 'Concept over-ear headphones', category: 'Accessories', href: '#product-cards', image: '/images/audio.png', alt: 'Illustrative black over-ear headphones', price: null, currency: null, badges: [] },
  { id: 'sample-gaming', name: 'Concept wireless controller', category: 'Gaming', href: '#product-cards', image: '/images/gaming.png', alt: 'Illustrative graphite game controller', price: null, currency: null, badges: [{ label: 'Promo label', variant: 'promo' }] },
];

/*
 * Formatting fixtures for the <Price> component only. These numbers and the
 * currency are arbitrary test values, not ZEEDAT prices; the showcase labels them.
 */
export const priceFormattingFixtures = [
  { label: 'Known price', amount: 1234.5, currency: 'USD' },
  { label: 'Sale (compare-at higher)', amount: 80, compareAt: 100, currency: 'USD' },
  { label: 'Unknown amount', amount: null, currency: 'USD' },
  { label: 'Missing currency', amount: 50, currency: null },
];

export const sampleBreadcrumbs = [
  { label: 'Home', href: '#breadcrumbs' },
  { label: 'Computers', href: '#breadcrumbs' },
  { label: 'Laptops', href: '#breadcrumbs' },
  { label: 'Concept laptop, carbon' },
];

export const sampleCategoryOptions = ['Smartphones', 'Computers', 'Mobile accessories', 'Computer accessories', 'Gaming'];
