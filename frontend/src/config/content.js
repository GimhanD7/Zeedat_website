/*
 * Website content model (Module 14): which parts of the site staff can edit
 * and which fields each part has. Plain data, so the admin forms
 * (admin/content/ContentFields.jsx), the checks (utils/content.js) and the PHP
 * API (backend/config/contracts.json, written by `npm run contracts`) all
 * follow the same definition.
 *
 * There is no HTML, script, style or free URL field anywhere: text is plain
 * text, links choose a page of this site, images come from the media library.
 *
 * Field types:
 *   text, longtext     plain text (`max` characters)
 *   number             whole number between `min` and `max`
 *   toggle             true or false
 *   choice             one of `options`
 *   time, datetime     HH:MM, and YYYY-MM-DDTHH:MM in Sri Lanka time
 *   district, postalCode, coordinate   parts of a store address
 *   phone, email, url  checked contact details (`hosts` limits a url's site)
 *   link               a page of this site, as { route, ... } (utils/routes.js)
 *   cta                a labelled link: { label, link }
 *   image              { src, alt, caption? }
 *   category           a category slug
 *   subcategories      sub-categories: slugs of `category`, or { department, sub }
 *                      objects when no category is fixed
 *   products, product  catalogue product ids
 *   group              nested `fields`
 *   list               repeated `fields` (`min` to `max` rows, called `noun`)
 * Every field can have `required`, `hint` and, for lists, `rowLabel` (the
 * field that names a row).
 */

const EYEBROW = { key: 'eyebrow', label: 'Small heading', type: 'text', max: 40, hint: 'The short line above the title.' };
const title = (max = 70) => ({ key: 'title', label: 'Title', type: 'text', max, required: true });
const text = (max = 220) => ({ key: 'text', label: 'Text', type: 'longtext', max });
const ACCENT = { key: 'accent', label: 'Underlined words', type: 'text', max: 40, hint: 'Must match words in the title exactly. Leave empty for none.' };
const cta = (key = 'link', label = 'Link', required = false) => ({ key, label, type: 'cta', required });
const image = (required = false) => ({ key: 'image', label: 'Image', type: 'image', required });
const products = (max, hint) => ({ key: 'products', label: 'Products', type: 'products', min: 1, max, required: true, hint });

/** Homepage sections. `tones` lets staff pick the background; `repeatable` allows more than one. */
export const SECTION_TYPES = {
  hero: {
    label: 'Main banner', description: 'The large banner at the top of the page.', tones: false, repeatable: false,
    fields: [EYEBROW, title(60), ACCENT, text(), cta('primary', 'Main button', true), cta('secondary', 'Second button'), { ...image(true), caption: true }, { key: 'indexLabel', label: 'Name of the category list', type: 'text', max: 40 }],
  },
  categoryIndex: {
    label: 'Category list', description: 'Links to the categories, with a picture for each.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), { key: 'items', label: 'Categories', type: 'list', noun: 'category', min: 1, max: 12, rowLabel: 'slug', fields: [{ key: 'slug', label: 'Category', type: 'category', required: true }, image()] }],
  },
  featuredProducts: {
    label: 'Featured products', description: 'One large product and up to four smaller ones.', tones: true, repeatable: true,
    fields: [EYEBROW, title(), text(140), products(5, 'The first one is shown large.'), cta()],
  },
  productRail: {
    label: 'Product row', description: 'A row of products that scrolls sideways, such as new arrivals.', tones: true, repeatable: true,
    fields: [EYEBROW, title(), products(12), cta()],
  },
  promoSplit: {
    label: 'Promotional banners', description: 'One or two banners side by side.', tones: false, repeatable: true,
    fields: [{
      key: 'panels', label: 'Banners', type: 'list', noun: 'banner', min: 1, max: 2, rowLabel: 'title',
      fields: [{ key: 'style', label: 'Colour', type: 'choice', required: true, options: [{ value: 'yellow', label: 'Yellow' }, { value: 'black', label: 'Black' }] }, EYEBROW, title(), text(), cta('link', 'Button', true), image()],
    }],
  },
  spotlight: {
    label: 'Spotlight with products', description: 'A picture banner with shortcuts, beside four products.', tones: true, repeatable: true,
    fields: [EYEBROW, title(), {
      key: 'spotlight', label: 'Banner', type: 'group',
      fields: [title(), text(), image(true), { key: 'shortcuts', label: 'Shortcuts', type: 'subcategories', max: 6 }, cta()],
    }, products(4)],
  },
  collectionTabs: {
    label: 'Collections in tabs', description: 'Two or three collections; visitors switch between them.', tones: true, repeatable: true,
    fields: [EYEBROW, title(), {
      key: 'tabs', label: 'Collections', type: 'list', noun: 'collection', min: 1, max: 3, rowLabel: 'label',
      fields: [{ key: 'label', label: 'Tab name', type: 'text', max: 24, required: true }, title(), text(), image(true), products(4), cta()],
    }],
  },
  accessories: {
    label: 'Mobile accessories', description: 'A picture, shortcuts and a short product list.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), image(true), { key: 'shortcuts', label: 'Shortcuts', type: 'subcategories', category: 'mobile-accessories', max: 8 }, products(6), cta()],
  },
  brandWall: {
    label: 'Brands', description: 'Names of the brands in the store, from the brand list.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), { key: 'limit', label: 'Number of brands', type: 'number', min: 3, max: 36, required: true }, cta()],
  },
  specialOffers: {
    label: 'Special offers', description: 'Products with a promotional price. Running campaigns add their products here.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), {
      key: 'offers', label: 'Offers', type: 'list', noun: 'offer', min: 0, max: 8, rowLabel: 'label', hint: 'Prices come from the product, so set its promotional price first.',
      fields: [{ key: 'product', label: 'Product', type: 'product', required: true }, { key: 'label', label: 'Tag on the product', type: 'text', max: 20, required: true }],
    }, { key: 'empty', label: 'When there are no offers', type: 'group', fields: [title(), text(), cta()] }],
  },
  careIntro: {
    label: 'ZEEDAT Care', description: 'Introduces the repair services.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), text(), { key: 'areas', label: 'Services', type: 'list', noun: 'service', min: 0, max: 5, rowLabel: 'title', fields: [title(50), { key: 'status', label: 'Note', type: 'text', max: 50, required: true }] }, cta()],
  },
  benefits: {
    label: 'Store benefits', description: 'Short facts about shopping here. State only what is confirmed.', tones: true, repeatable: false,
    fields: [title(), {
      key: 'items', label: 'Benefits', type: 'list', noun: 'benefit', min: 1, max: 6, rowLabel: 'title',
      fields: [
        { key: 'icon', label: 'Icon', type: 'choice', required: true, options: [{ value: 'layers', label: 'Layers' }, { value: 'wrench', label: 'Wrench' }, { value: 'truck', label: 'Delivery truck' }, { value: 'shield', label: 'Shield' }] },
        title(40), text(140), { key: 'pending', label: 'Mark as “To be confirmed”', type: 'toggle' }, { key: 'link', label: 'Opens', type: 'link' },
      ],
    }],
  },
  newsletter: {
    label: 'Newsletter', description: 'Email sign-up. It is not connected yet and says so.', tones: true, repeatable: false,
    fields: [EYEBROW, title(), ACCENT, text()],
  },
};

export const SECTION_TONES = [{ value: 'light', label: 'White' }, { value: 'pearl', label: 'Pearl' }, { value: 'dark', label: 'Black' }];

/** Announcement bar, used by the navigation document and by campaigns. */
const ANNOUNCEMENT_FIELDS = [
  { key: 'message', label: 'Message', type: 'text', max: 120, required: true },
  cta('link', 'Link'),
  { key: 'note', label: 'Small note', type: 'text', max: 30 },
];

const CONTACT_HOURS = {
  key: 'hours', label: 'Opening hours', type: 'list', noun: 'row', min: 0, max: 7, rowLabel: 'days',
  fields: [{ key: 'days', label: 'Days', type: 'text', max: 40, required: true, hint: 'For example: Monday to Friday' }, { key: 'closed', label: 'Closed', type: 'toggle' }, { key: 'opens', label: 'Opens', type: 'time' }, { key: 'closes', label: 'Closes', type: 'time' }],
};
const social = (key, label, host) => ({ key, label, type: 'url', max: 200, hosts: [host], hint: `Full address, starting with https://${host}` });
const seoPage = (key, label) => ({ key, label, type: 'group', fields: [{ key: 'title', label: 'Page title', type: 'text', max: 60 }, { key: 'description', label: 'Description', type: 'longtext', max: 160 }] });

/** Single documents besides the homepage. `fields` describes the whole document. */
export const CONTENT_DOCUMENTS = {
  homepage: { label: 'Homepage', description: 'Banners, product rows and the order of the sections.', path: 'homepage' },
  navigation: {
    label: 'Menu and announcement', description: 'The bar above the header and the pictures in the category menu.', path: 'navigation',
    fields: [
      { key: 'announcement', label: 'Announcement bar', type: 'group', toggle: 'enabled', fields: ANNOUNCEMENT_FIELDS },
      { key: 'showBrands', label: 'Show “Brands” in the menu', type: 'toggle' },
      { key: 'links', label: 'Extra menu links', type: 'list', noun: 'link', min: 0, max: 2, rowLabel: 'label', hint: 'Shown after the categories.', fields: [{ key: 'label', label: 'Text', type: 'text', max: 24, required: true }, { key: 'link', label: 'Opens', type: 'link', required: true }] },
      {
        key: 'panels', label: 'Category menu banners', type: 'list', noun: 'banner', min: 0, max: 12, rowLabel: 'slug', hint: 'The banner beside each category’s links.',
        fields: [{ key: 'slug', label: 'Category', type: 'category', required: true }, EYEBROW, title(60), image()],
      },
    ],
  },
  footer: {
    label: 'Footer', description: 'Links and text at the bottom of every page.', path: 'footer',
    fields: [
      { key: 'tagline', label: 'Tagline', type: 'text', max: 60, required: true },
      { key: 'statement', label: 'Short description', type: 'longtext', max: 160 },
      { key: 'notice', label: 'Notice', type: 'longtext', max: 240, hint: 'Small print beside the copyright line.' },
      { key: 'columns', label: 'Link columns', type: 'list', noun: 'column', min: 1, max: 4, rowLabel: 'title', fields: [title(24), { key: 'links', label: 'Links', type: 'list', noun: 'link', min: 1, max: 12, rowLabel: 'label', fields: [{ key: 'label', label: 'Text', type: 'text', max: 40, required: true }, { key: 'link', label: 'Opens', type: 'link', required: true }] }] },
      { key: 'legal', label: 'Legal links', type: 'list', noun: 'link', min: 1, max: 5, rowLabel: 'label', hint: 'Keep the privacy policy and the terms here.', fields: [{ key: 'label', label: 'Text', type: 'text', max: 40, required: true }, { key: 'link', label: 'Opens', type: 'link', required: true }] },
    ],
  },
  business: {
    label: 'Contact and social media', description: 'Phone, email, WhatsApp, stores and profiles. Empty fields show “to be confirmed”.', path: 'business',
    fields: [
      { key: 'contact', label: 'Contact details', type: 'group', fields: [{ key: 'phone', label: 'Phone', type: 'phone' }, { key: 'email', label: 'Email', type: 'email' }, { key: 'whatsapp', label: 'WhatsApp number', type: 'phone' }] },
      { ...CONTACT_HOURS, key: 'supportHours', label: 'Support hours' },
      { key: 'social', label: 'Social media', type: 'group', fields: [social('facebook', 'Facebook', 'facebook.com'), social('instagram', 'Instagram', 'instagram.com'), social('tiktok', 'TikTok', 'tiktok.com'), social('youtube', 'YouTube', 'youtube.com'), social('linkedin', 'LinkedIn', 'linkedin.com')] },
      {
        key: 'stores', label: 'Stores', type: 'list', noun: 'store', min: 0, max: 10, rowLabel: 'name',
        fields: [
          { key: 'name', label: 'Store name', type: 'text', max: 60, required: true }, { key: 'line1', label: 'Street address', type: 'text', max: 120 }, { key: 'line2', label: 'Address line 2', type: 'text', max: 120 },
          { key: 'city', label: 'City or town', type: 'text', max: 60 }, { key: 'district', label: 'District', type: 'district' }, { key: 'postalCode', label: 'Postal code', type: 'postalCode' },
          { key: 'phone', label: 'Phone', type: 'phone' }, { key: 'email', label: 'Email', type: 'email' }, CONTACT_HOURS,
          { key: 'lat', label: 'Map latitude', type: 'coordinate', min: 5.8, max: 10 }, { key: 'lng', label: 'Map longitude', type: 'coordinate', min: 79.4, max: 82 },
        ],
      },
    ],
  },
  seo: {
    label: 'Search engines', description: 'Titles and descriptions shown in search results and shared links.', path: 'seo',
    fields: [
      { key: 'suffix', label: 'Added after page titles', type: 'text', max: 30, required: true, hint: 'For example: “Laptops | ZEEDAT”.' },
      { key: 'description', label: 'General description', type: 'longtext', max: 160, required: true, hint: 'Used where a page has no description of its own.' },
      { key: 'pages', label: 'Pages', type: 'group', fields: [seoPage('home', 'Homepage'), seoPage('shop', 'All products'), seoPage('brands', 'Brands'), seoPage('repairs', 'ZEEDAT Care'), seoPage('contact', 'Contact us'), seoPage('about', 'About ZEEDAT')] },
    ],
  },
};

/**
 * A campaign replaces parts of the site between two dates. Each part is
 * optional; what it does not replace stays as published.
 */
export const CAMPAIGN_FIELDS = [
  { key: 'name', label: 'Campaign name', type: 'text', max: 80, required: true, hint: 'Only staff see this.' },
  { key: 'startsAt', label: 'Starts', type: 'datetime', required: true },
  { key: 'endsAt', label: 'Ends', type: 'datetime', required: true },
  { key: 'hero', label: 'Main homepage banner', type: 'group', toggle: 'enabled', hint: 'Takes the place of the homepage’s main banner.', fields: SECTION_TYPES.hero.fields.filter(field => field.key !== 'indexLabel') },
  { key: 'announcement', label: 'Announcement bar', type: 'group', toggle: 'enabled', hint: 'Takes the place of the bar above the header.', fields: ANNOUNCEMENT_FIELDS },
  { key: 'offers', label: 'Products in “Special offers”', type: 'list', noun: 'offer', min: 0, max: 8, rowLabel: 'label', hint: 'Prices come from the product. Set its promotional price and dates on the product page.', fields: SECTION_TYPES.specialOffers.fields.find(field => field.key === 'offers').fields },
];

/** draft: only staff see it. published: runs between its dates. ended early: paused. */
export const CAMPAIGN_STATES = {
  draft: { label: 'Draft', tone: 'idle' },
  scheduled: { label: 'Scheduled', tone: 'active' },
  running: { label: 'Running', tone: 'done' },
  ended: { label: 'Ended', tone: 'idle' },
};

export const COUPON_TYPES = [
  { value: 'percent', label: 'Percentage off' },
  { value: 'fixed', label: 'Amount off' },
];
export const COUPON_CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,23}$/;

export const MEDIA_LIMITS = {
  maxFiles: 10,
  maxBytes: 5 * 1024 * 1024,
  types: { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' },
};

/** Pages a link can open, in the order the link menu lists them. `needs` names the second choice. */
export const LINK_TARGETS = [
  { id: 'home', label: 'Homepage', link: { route: 'home' } },
  { id: 'shop', label: 'All products', link: { route: 'shop' } },
  { id: 'category', label: 'A category', link: { route: 'category' }, needs: 'category' },
  { id: 'product', label: 'A product', link: { route: 'product' }, needs: 'product' },
  { id: 'brands', label: 'All brands', link: { route: 'brands' } },
  { id: 'brand', label: 'A brand', link: { route: 'brand' }, needs: 'brand' },
  { id: 'repairs', label: 'ZEEDAT Care', link: { route: 'repairs' } },
  { id: 'repairs-book', label: 'Request a repair', link: { route: 'repairs', section: 'book' } },
  { id: 'repairs-track', label: 'Track a repair', link: { route: 'repairs', section: 'track' } },
  { id: 'info', label: 'An information page', link: { route: 'info' }, needs: 'info' },
  { id: 'anchor', label: 'A section of the homepage', link: { route: 'anchor' }, needs: 'anchor' },
];
