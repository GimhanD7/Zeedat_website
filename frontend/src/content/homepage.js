/*
 * HOMEPAGE CONTENT, shaped like a CMS document.
 *
 * - `sections` render in order; set `enabled: false` to hide one.
 * - `type` picks the component (see components/home/registry.js).
 * - Products are referenced by id and resolved through services/productService.js.
 * - Links are data ({ route, ... }), turned into URLs by hrefFor() in utils/routes.js.
 * - Images are local paths under /public; `null` shows a labelled placeholder.
 *
 * Copy rules: describe only what ZEEDAT has confirmed (its departments and that
 * repairs are optional). No prices, stock, delivery times, warranty terms or
 * "best/cheapest" claims. Unknowns say "to be confirmed".
 * Validated by utils/homepageContent.js (and tests/homepage.test.js).
 */

const CONCEPT = 'Concept image';

export const homepageContent = {
  id: 'homepage',
  version: 1,
  sections: [
    {
      id: 'hero', type: 'hero', enabled: true,
      props: {
        eyebrow: 'ZEEDAT · Connecting You, Always.',
        title: 'The tech you reach for first.',
        accent: 'first.',
        text: 'Smartphones, computers, accessories and gaming in one store, with optional repairs when a device needs attention.',
        primary: { label: 'Shop smartphones', link: { route: 'category', slug: 'smartphones' } },
        secondary: { label: 'Browse categories', link: { route: 'anchor', id: 'departments' } },
        image: { src: '/images/phone-hero.png', alt: `${CONCEPT}: two graphite smartphones with amber screens`, caption: 'Concept imagery · product photography to come' },
        indexLabel: 'Categories',
      },
    },
    {
      id: 'departments', type: 'categoryIndex', enabled: true,
      props: {
        eyebrow: 'Shop by category',
        title: 'Eight categories. Start anywhere.',
        items: [
          { slug: 'smartphones', image: { src: '/images/phone-hero.png', alt: `${CONCEPT}: graphite smartphones` } },
          { slug: 'laptops', image: { src: '/images/laptop.png', alt: `${CONCEPT}: graphite laptop` } },
          { slug: 'desktop-computers', image: null },
          { slug: 'mobile-accessories', image: null },
          { slug: 'computer-accessories', image: null },
          { slug: 'gaming-accessories', image: { src: '/images/gaming.png', alt: `${CONCEPT}: graphite game controller` } },
          { slug: 'audio-devices', image: { src: '/images/audio.png', alt: `${CONCEPT}: black over-ear headphones` } },
          { slug: 'storage-networking', image: null },
        ],
      },
    },
    {
      id: 'featured', type: 'featuredProducts', enabled: true, tone: 'pearl',
      props: {
        eyebrow: 'Featured',
        title: 'A first look across the store.',
        text: 'One pick from each corner of ZEEDAT.',
        products: ['s-001', 's-005', 's-017', 's-025', 's-021'],
        link: { label: 'Shop all products', link: { route: 'shop' } },
      },
    },
    {
      id: 'new-arrivals', type: 'productRail', enabled: true, tone: 'light',
      props: {
        eyebrow: 'Just in',
        title: 'New arrivals',
        products: ['s-032', 's-036', 's-016', 's-018', 's-030', 's-023', 's-015', 's-003'],
      },
    },
    {
      id: 'campaigns', type: 'promoSplit', enabled: true,
      props: {
        panels: [
          {
            style: 'yellow',
            eyebrow: 'Gaming',
            title: 'Build the setup you keep coming back to.',
            link: { label: 'Shop gaming accessories', link: { route: 'category', slug: 'gaming-accessories' } },
            image: { src: '/images/gaming.png', alt: `${CONCEPT}: graphite game controller` },
          },
          {
            style: 'black',
            eyebrow: 'Power & cables',
            title: 'Charged, connected, ready to go.',
            text: 'Chargers, cables and power banks for phones, tablets and laptops.',
            link: { label: 'Shop power accessories', link: { route: 'category', slug: 'mobile-accessories', sub: 'chargers-adapters' } },
          },
        ],
      },
    },
    {
      id: 'trending-smartphones', type: 'spotlight', enabled: true, tone: 'light',
      props: {
        eyebrow: 'Smartphones',
        title: 'Trending smartphones',
        spotlight: {
          title: 'Find the phone that fits your day.',
          text: 'Shop by what matters most to you.',
          image: { src: '/images/phone-hero.png', alt: `${CONCEPT}: graphite smartphones` },
          shortcuts: [
            { department: 'smartphones', sub: 'camera-focused-phones' },
            { department: 'smartphones', sub: 'long-battery-life' },
            { department: 'smartphones', sub: '5g-phones' },
            { department: 'smartphones', sub: 'compact-phones' },
          ],
          link: { label: 'All smartphones', link: { route: 'category', slug: 'smartphones' } },
        },
        products: ['s-031', 's-033', 's-034', 's-002'],
      },
    },
    {
      id: 'computers-gaming', type: 'collectionTabs', enabled: true, tone: 'dark',
      props: {
        eyebrow: 'Collections',
        title: 'Work hard. Play harder.',
        tabs: [
          {
            label: 'Computers',
            title: 'Laptops and desktops.',
            text: 'From everyday laptops to parts for building your own PC.',
            image: { src: '/images/laptop.png', alt: `${CONCEPT}: graphite laptop` },
            products: ['s-005', 's-036', 's-007', 's-008'],
            link: { label: 'Shop laptops', link: { route: 'category', slug: 'laptops' } },
          },
          {
            label: 'Gaming',
            title: 'Controllers, headsets and gear.',
            text: 'Accessories for the couch, the desk and on the go.',
            image: { src: '/images/gaming.png', alt: `${CONCEPT}: graphite game controller` },
            products: ['s-025', 's-026', 's-027', 's-028'],
            link: { label: 'Shop gaming accessories', link: { route: 'category', slug: 'gaming-accessories' } },
          },
        ],
      },
    },
    {
      id: 'mobile-accessories', type: 'accessories', enabled: true, tone: 'pearl',
      props: {
        eyebrow: 'Mobile accessories',
        title: 'Protect it. Power it. Wear it.',
        image: { src: '/images/audio.png', alt: `${CONCEPT}: black over-ear headphones` },
        shortcuts: ['cases-covers', 'screen-protectors', 'chargers-adapters', 'power-banks', 'cables', 'smartwatches'],
        products: ['s-013', 's-015', 's-018', 's-012'],
        link: { label: 'All mobile accessories', link: { route: 'category', slug: 'mobile-accessories' } },
      },
    },
    {
      id: 'brands', type: 'brandWall', enabled: true, tone: 'light',
      props: {
        eyebrow: 'Shop by brand',
        title: 'Brands',
        limit: 18,
        link: { label: 'All brands', link: { route: 'brands' } },
      },
    },
    {
      id: 'offers', type: 'specialOffers', enabled: true, tone: 'dark',
      props: {
        eyebrow: 'Special offers',
        title: 'Offers land here first.',
        // Add confirmed offers as { product: 's-…', label: 'Offer' } with real prices in the catalogue.
        offers: [],
        empty: {
          title: 'No offers are running yet',
          text: 'Confirmed offers will appear in this space with their prices and dates.',
          link: { label: 'Get updates', link: { route: 'anchor', id: 'newsletter' } },
        },
      },
    },
    {
      id: 'care', type: 'careIntro', enabled: true, tone: 'light',
      props: {
        eyebrow: 'ZEEDAT Care',
        title: 'Optional repairs, alongside the store.',
        text: 'Request a repair or upgrade, get a reference number and follow each stage online. Pricing and turnaround will be published once confirmed.',
        areas: [
          { title: 'Mobile phones', status: 'Pricing to be confirmed' },
          { title: 'Laptops & desktops', status: 'Pricing to be confirmed' },
          { title: 'Hardware upgrades', status: 'Pricing to be confirmed' },
        ],
        link: { label: 'About repair services', link: { route: 'repairs' } },
      },
    },
    {
      id: 'benefits', type: 'benefits', enabled: true, tone: 'pearl',
      props: {
        title: 'Shopping with ZEEDAT',
        items: [
          { icon: 'layers', title: 'Eight categories', text: 'Phones, computers, accessories, gaming, audio and networking in one store.', link: { route: 'shop' } },
          { icon: 'wrench', title: 'Optional repairs', text: 'Repair services when a device needs attention.', link: { route: 'repairs' } },
          { icon: 'truck', title: 'Delivery', text: 'Delivery areas, fees and times will be published here.', pending: true, link: { route: 'info', slug: 'delivery' } },
          { icon: 'shield', title: 'Returns & warranty', text: 'Return and warranty terms will be published here.', pending: true, link: { route: 'info', slug: 'returns' } },
        ],
      },
    },
    {
      id: 'newsletter', type: 'newsletter', enabled: true, tone: 'dark',
      props: {
        eyebrow: 'Newsletter',
        title: 'Hear about it first.',
        text: 'New arrivals, offers and store news. Sign-up opens when the store launches.',
      },
    },
  ],
};
