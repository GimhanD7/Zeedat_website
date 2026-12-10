/*
 * About and support page copy (CMS-shaped). Facts only: the product range,
 * the repair service and the brand line. No founding date, history, team,
 * customer numbers, awards or reviews until ZEEDAT supplies them.
 */
export const aboutContent = {
  title: 'Connecting You, Always.',
  intro: 'ZEEDAT is a technology store for smartphones, computers, accessories and gaming, with repairs and upgrades through ZEEDAT Care.',
  range: {
    title: 'What you’ll find here',
    text: 'Eight categories, from phones and laptops to the cables that keep them running.',
  },
  care: {
    title: 'When a device needs attention',
    text: 'ZEEDAT Care takes repair and upgrade requests for phones, laptops and desktop computers. Each request has a reference number and moves through seven stages you can follow.',
    link: { label: 'About ZEEDAT Care', link: { route: 'repairs' } },
  },
  pending: {
    title: 'Still to come',
    text: 'These will be added when ZEEDAT provides them.',
    items: ['Company story', 'Business registration details', 'The people behind ZEEDAT'],
  },
};

export const supportContent = {
  intro: 'Find an answer, follow an order or repair, or send a message.',
  tasks: [
    { title: 'Follow an order', text: 'Sign in to see each order and its progress.', link: { route: 'account', section: 'orders' } },
    { title: 'Track a repair', text: 'Use your reference number and contact detail.', link: { route: 'repairs', section: 'track' } },
    { title: 'Request a repair or upgrade', text: 'Describe the device and the problem.', link: { route: 'repairs', section: 'book' } },
    { title: 'Reset your password', text: 'Get a link to choose a new one.', link: { route: 'account', section: 'forgot-password' } },
  ],
  reading: [
    { title: 'Frequently asked questions', link: { route: 'info', slug: 'faq' } },
    { title: 'Delivery information', link: { route: 'info', slug: 'delivery' } },
    { title: 'Return and refund policy', link: { route: 'info', slug: 'returns' } },
    { title: 'Warranty information', link: { route: 'info', slug: 'warranty' } },
    { title: 'Store locations', link: { route: 'info', slug: 'stores' } },
  ],
};
