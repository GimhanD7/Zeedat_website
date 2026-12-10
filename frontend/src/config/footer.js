/*
 * Footer structure and the list of company, support and policy pages. Links
 * are data ({ route, ... }) so a CMS can manage them later; hrefFor() in
 * utils/routes.js turns them into URLs. Contact details, social accounts and
 * store information come from config/company.js and stay "to be confirmed"
 * until ZEEDAT supplies them.
 */
import { navCategories } from './navigation.js';

/** Pages at #/info/:slug (pages/company/InfoPages.jsx). group: footer column, or 'Legal' for the bottom row. */
export const infoPages = [
  { slug: 'support', title: 'Customer support', group: 'Support' },
  { slug: 'contact', title: 'Contact us', group: 'Support' },
  { slug: 'faq', title: 'Frequently asked questions', label: 'FAQs', group: 'Support' },
  { slug: 'delivery', title: 'Delivery information', group: 'Support' },
  { slug: 'returns', title: 'Return and refund policy', label: 'Returns and refunds', group: 'Support' },
  { slug: 'warranty', title: 'Warranty information', group: 'Support' },
  { slug: 'about', title: 'About ZEEDAT', group: 'Company' },
  { slug: 'stores', title: 'Store locations', group: 'Company' },
  { slug: 'privacy', title: 'Privacy policy', group: 'Legal' },
  { slug: 'terms', title: 'Terms and conditions', group: 'Legal' },
];

export const findInfoPage = slug => infoPages.find(page => page.slug === slug) || null;

const infoLinks = group => infoPages.filter(page => page.group === group)
  .map(page => ({ label: page.label || page.title, link: { route: 'info', slug: page.slug } }));

export const footerColumns = [
  {
    title: 'Shop',
    links: [
      { label: 'All products', link: { route: 'shop' } },
      ...navCategories.map(category => ({ label: category.label, link: { route: 'category', slug: category.slug } })),
    ],
  },
  {
    title: 'Services',
    links: [
      { label: 'ZEEDAT Care', link: { route: 'repairs' } },
      { label: 'Request a service', link: { route: 'repairs', section: 'book' } },
      { label: 'Track a repair', link: { route: 'repairs', section: 'track' } },
    ],
  },
  { title: 'Support', links: infoLinks('Support') },
  { title: 'Company', links: [...infoLinks('Company'), { label: 'Brand directory', link: { route: 'brands' } }] },
];

/** Bottom row, beside the copyright line. */
export const footerLegalLinks = infoLinks('Legal');

export const footerContent = {
  tagline: 'Connecting You, Always.',
  statement: 'Smartphones, computers, accessories and gaming, with optional repair services.',
  notice: 'Some images are concept illustrations.',
};
