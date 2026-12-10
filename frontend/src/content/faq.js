/*
 * Frequently asked questions (CMS-shaped). Answers describe how the site
 * works today. Anything that depends on a ZEEDAT decision says "to be
 * confirmed"; tests/company.test.js checks the wording.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';

export const faqGroups = [
  {
    id: 'shopping', title: 'Shopping',
    items: [
      { id: 'prices', question: 'Are the prices on the site final?', answer: 'Prices marked “Sample price” are placeholders in Sri Lankan rupees. Cart totals are provisional: ZEEDAT confirms the final amount before any payment.' },
      { id: 'compare', question: 'Can I compare products?', answer: 'Yes. Tick “Compare” on up to four products from the same category, then open the comparison.', link: { label: 'Compare products', link: { route: 'compare' } } },
      { id: 'saved', question: 'Why is my cart or wishlist empty on another device?', answer: SAMPLE_MODE ? 'Your cart, wishlist and comparison are saved in the browser you used. They don’t move between devices yet.' : 'As a guest, they are saved in the browser you used. Sign in and your cart and wishlist follow you to your other devices. Comparisons stay in the browser.' },
      { id: 'brands', question: 'Which brands do you sell?', answer: 'See the brand directory. Names marked as samples will be replaced when the brand list is confirmed.', link: { label: 'Brand directory', link: { route: 'brands' } } },
    ],
  },
  {
    id: 'orders', title: 'Orders and payment',
    items: [
      { id: 'guest', question: 'Do I need an account to order?', answer: 'No. You can check out as a guest. An account keeps your orders, addresses and service requests together.' },
      { id: 'place', question: 'Can I place a real order now?', answer: SAMPLE_MODE ? 'Not yet. Checkout is a preview: no order reaches ZEEDAT and no payment is taken.' : 'Not for sample products: those are test orders, so nothing is delivered and no payment is taken. Checkout says so before you place one.' },
      { id: 'payment', question: 'How can I pay?', answer: 'Payment methods are to be confirmed. Card details will only ever be entered on a payment provider’s secure page, never on this site.' },
      { id: 'track-order', question: 'Where do I see my order?', answer: 'Sign in and open “My orders” to see each order and its progress.', link: { label: 'My orders', link: { route: 'account', section: 'orders' } } },
    ],
  },
  {
    id: 'delivery', title: 'Delivery and pickup',
    items: [
      { id: 'areas', question: 'Where do you deliver?', answer: 'Checkout accepts addresses in Sri Lanka. Delivery areas, fees and times are to be confirmed.', link: { label: 'Delivery information', link: { route: 'info', slug: 'delivery' } } },
      { id: 'pickup', question: 'Can I collect from a store?', answer: 'Store pickup is planned as a checkout option. The pickup location and hours are to be confirmed.', link: { label: 'Store locations', link: { route: 'info', slug: 'stores' } } },
    ],
  },
  {
    id: 'after', title: 'Returns and warranty',
    items: [
      { id: 'return', question: 'Can I return a product?', answer: 'The return and refund policy is to be confirmed, including which items qualify and by when.', link: { label: 'Return and refund policy', link: { route: 'info', slug: 'returns' } } },
      { id: 'warranty', question: 'Do products come with a warranty?', answer: 'Warranty terms are to be confirmed for each product and will be shown on its page.', link: { label: 'Warranty information', link: { route: 'info', slug: 'warranty' } } },
    ],
  },
  {
    id: 'care', title: 'Repairs and upgrades',
    items: [
      { id: 'book', question: 'How do I request a repair?', answer: 'Use the ZEEDAT Care form. You get a reference number and can follow the request through seven stages.', link: { label: 'ZEEDAT Care', link: { route: 'repairs' } } },
      { id: 'repair-cost', question: 'What does a repair cost?', answer: 'Repair pricing is to be confirmed. In the service workflow a quotation follows the inspection.' },
    ],
  },
  {
    id: 'account', title: 'Account and privacy',
    items: [
      { id: 'password', question: 'I forgot my password. What now?', answer: 'Request a reset link from the sign-in page.', link: { label: 'Reset your password', link: { route: 'account', section: 'forgot-password' } } },
      { id: 'storage', question: 'What does this site store on my device?', answer: 'Your cart, wishlist, comparison, recently viewed products and recent searches, and a few technical details. The privacy page lists everything.', link: { label: 'Privacy policy', link: { route: 'info', slug: 'privacy' } } },
    ],
  },
];
