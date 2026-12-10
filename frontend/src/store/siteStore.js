import { create } from 'zustand';
import { SAMPLE_MODE } from '../config/dataSource.js';
import { COMPANY } from '../config/company.js';
import { footerColumns, footerContent, footerLegalLinks } from '../config/footer.js';
import { announcement, navCategories } from '../config/navigation.js';
import { homepageContent } from '../content/homepage.js';
import { sampleBrands } from '../mocks/brands.js';
import { SAMPLE_CHECKOUT_CONFIG } from '../mocks/checkoutConfig.js';
import { SAMPLE_BRANDS } from '../mocks/products.js';
import { withCampaigns } from '../utils/content.js';

/*
 * Published website content (Module 14): menu, announcement, footer, contact
 * details, search settings, homepage and running campaigns. It starts from
 * the files in config/ and content/, and apply() puts newer documents over
 * them: from the API when the site starts, from the mock CMS on publish, and
 * from the editor in a preview window. In memory only.
 *
 * `navigation` and `homepage` have running campaigns applied; `documents`
 * keeps what was published. Shapes: config/content.js.
 *
 * Also from GET /site: `brands` ([{ slug, name, productCount }]), `checkout`
 * (delivery and payment choices; null until loaded) and `isSample` (the
 * database holds illustrative records, so the site says so).
 */
const { label, ...announcementLink } = announcement.link;

export const DEFAULT_DOCUMENTS = {
  homepage: { sections: homepageContent.sections },
  navigation: {
    announcement: { enabled: true, message: announcement.message, link: { label, link: announcementLink }, note: announcement.note },
    showBrands: true,
    links: [{ label: 'Repair services', link: { route: 'repairs' } }],
    panels: navCategories.map(({ slug, feature }) => ({ slug, eyebrow: feature.eyebrow, title: feature.title, image: feature.image ? { src: feature.image, alt: `Concept image: ${feature.eyebrow.toLowerCase()}` } : null })),
  },
  footer: { ...footerContent, columns: footerColumns, legal: footerLegalLinks },
  business: {
    contact: { phone: COMPANY.phone || '', email: COMPANY.email || '', whatsapp: '' },
    supportHours: (COMPANY.supportHours || []).map(row => ({ days: row.days, closed: Boolean(row.closed), opens: row.opens || '', closes: row.closes || '' })),
    social: Object.fromEntries(COMPANY.social.map(item => [item.id, item.url || ''])),
    stores: [],
  },
  seo: {
    suffix: 'ZEEDAT',
    description: 'Smartphones, computers, accessories and gaming, with optional repair services.',
    pages: {
      home: { title: 'ZEEDAT — Connecting You, Always.', description: '' }, shop: { title: '', description: '' }, brands: { title: '', description: '' },
      repairs: { title: '', description: '' }, contact: { title: '', description: '' }, about: { title: '', description: '' },
    },
  },
};

const compose = (documents, campaigns) => ({ documents, campaigns, ...documents, ...withCampaigns(documents, campaigns) });

const initialStore = () => (SAMPLE_MODE
  ? { brands: [...SAMPLE_BRANDS, ...sampleBrands], checkout: SAMPLE_CHECKOUT_CONFIG, isSample: true }
  : { brands: [], checkout: null, isSample: false });

export const useSiteStore = create(set => ({
  ...compose(DEFAULT_DOCUMENTS, []),
  ...initialStore(),
  /** Takes the whole answer of GET /site (services/siteService.js). */
  hydrate({ documents, campaigns, brands, checkout, isSample }) {
    set({ ...compose({ ...DEFAULT_DOCUMENTS, ...documents }, campaigns), brands, checkout, isSample });
  },
  /** Replaces some documents and, when given, the running campaigns. Missing documents keep their current value. */
  apply(documents = {}, campaigns) {
    set(state => compose({ ...state.documents, ...Object.fromEntries(Object.entries(documents).filter(([key, value]) => key in DEFAULT_DOCUMENTS && value)) }, campaigns || state.campaigns));
  },
  reset: () => set({ ...compose(DEFAULT_DOCUMENTS, []), ...initialStore() }),
}));

export const siteContent = () => useSiteStore.getState();
