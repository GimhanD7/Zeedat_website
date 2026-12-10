// Illustrative collection only. Replace with verified API data before launch.
export const categories = [
  { name: 'Smartphones', icon: 'phone', caption: 'Your world, in your pocket.' },
  { name: 'Computers', icon: 'laptop', caption: 'Make room for bigger ideas.' },
  { name: 'Audio', icon: 'audio', caption: 'Find your everyday soundtrack.' },
  { name: 'Gaming', icon: 'gaming', caption: 'A little more play.' },
];

export const products = [
  { id: 'phone', categorySlug: 'smartphones', name: 'The everyday flagship', category: 'Smartphones', image: '/images/phone-hero.png', alt: 'Illustrative graphite smartphones with an amber screen', finish: 'Graphite', description: 'A look at a modern smartphone setup. A clean silhouette, a graphite finish, and room for everything your day brings.', details: ['Smartphone concept', 'Graphite finish', 'Illustrative device imagery'], tag: 'STAY CONNECTED' },
  { id: 'laptop', categorySlug: 'laptops', name: 'Your next workspace', category: 'Computers', image: '/images/laptop.png', alt: 'Illustrative graphite laptop with an amber screen', finish: 'Carbon', description: 'From your first idea to the final edit. Explore the laptop category and imagine a workspace that goes where you do.', details: ['Laptop concept', 'Carbon finish', 'Illustrative device imagery'], tag: 'CREATE MORE' },
  { id: 'audio', categorySlug: 'audio-devices', name: 'A moment of your own', category: 'Audio', image: '/images/audio.png', alt: 'Illustrative black over-ear headphones', finish: 'Black', description: 'A considered addition to your everyday carry. Discover a collection inspired by music, focus, and the moments in between.', details: ['Over-ear headphone concept', 'Black finish', 'Illustrative device imagery'], tag: 'TUNE IN' },
  { id: 'gaming', categorySlug: 'gaming-accessories', name: 'Ready for your next game', category: 'Gaming', image: '/images/gaming.png', alt: 'Illustrative graphite game controller', finish: 'Graphite', description: 'Make a little space for play. Explore gaming accessories for the setup you want to build next.', details: ['Controller concept', 'Graphite finish', 'Illustrative device imagery'], tag: 'PLAY YOUR WAY' },
];

export function filterProducts(items, category, query) {
  const term = query.trim().toLowerCase();
  return items.filter(item => (category === 'All tech' || item.category === category)
    && `${item.name} ${item.category} ${item.finish} ${item.description}`.toLowerCase().includes(term));
}
