# ZEEDAT homepage (Module 03)

Editorial campaign homepage built from CMS-shaped content. Every product, price and image on it is a labelled sample until ZEEDAT enters its own, and nothing on it states a policy that ZEEDAT has not confirmed.

## How it fits together

```text
content/homepage.js          sections[] document (order, tone, copy, product ids, link objects)
  → services/homepageService.js   getHomepageContent(): reads store/siteStore.js (edited in the CMS, docs/cms.md), validates, drops disabled sections
  → hooks/useHomepageContent.js   loading / ready / error + retry
  → pages/HomePage.jsx            skeleton, error state, renders each section via the registry
  → components/home/registry.js   type → component
  → components/home/*.jsx         one component per section type
```

- **Products**: sections reference product ids. `hooks/useProducts.js` loads them from the API through `services/productService.js` as `ProductCard` shapes. Unknown ids are skipped, so a CMS can reference a removed product without breaking the page.
- **Links** are data, for example `{ route: 'category', slug: 'gaming-accessories', sub: 'controllers' }, `{ route: 'shop' }``, `{ route: 'info', slug: 'faq' }` or `{ route: 'anchor', id: 'care' }`. They are turned into URLs by `hrefFor()` in `utils/routes.js`, so moving to path URLs later changes nothing in the content.
- **Validation**: `utils/homepageContent.js` checks for:
  - unique slug ids and known section types
  - boolean `enabled` and known tones
  - product references that exist and links that resolve to real pages
  - anchors that point at a section id
  - alt text on every image
  - no commercial keys (`price`, `compareAt`, `currency`, `stock`, `rating`) in page content

  Problems are logged in development, and the tests fail on them.
- **Resilience**: each section renders inside an error boundary, so one bad section is skipped rather than blanking the page.

## Sections

| # | id / type | Tone | Composition |
|---|-----------|------|-------------|
| 1 | `hero` / hero | black | Uppercase display headline with a yellow accent word. The concept phone render bleeds off the right edge (masked into black). The Z slash draws in once and marks the seam (desktop only). A numbered 01–08 category index closes the band (4 columns from 768px, 8 from 1280px). Holds the page's only `<h1>` |
| 2 | `departments` / categoryIndex | white | Editorial numbered list of the eight categories ("Eight categories. Start anywhere.") with group names. On desktop a sticky preview follows hover and focus. Categories without photography show a labelled placeholder |
| 3 | `featured` / featuredProducts | pearl | Asymmetric: one large card beside a 2×2 group (four in a row on tablets) |
| 4 | `new-arrivals` / productRail | white | Scroll-snap rail aligned to the container edge, with previous/next buttons that disable at either end |
| 5 | `campaigns` / promoSplit | white | Unequal panels: yellow with the controller multiplied into it, and black type-only with the solid Z slash |
| 6 | `trending-smartphones` / spotlight | white | Black campaign panel (image + shop-by-need chips) beside a 2×2 product group |
| 7 | `computers-gaming` / collectionTabs | black | ARIA tabs (Computers, Gaming); each panel has an image plate and copy plus four products |
| 8 | `mobile-accessories` / accessories | pearl | Large image plate, sub-category chips and a compact product list (rows, not cards) |
| 9 | `brands` / brandWall | white | Ruled typographic grid of brand names (text, never logos), marked as a preview list |
| 10 | `offers` / specialOffers | black | One orange outline stroke. With `offers: []` it says no offers are running yet. Add `{ product, label }` entries only for confirmed offers |
| 11 | `care` / careIntro | white | Carbon panel with a large yellow "CARE" word beside the introduction. Service areas are marked "Pricing to be confirmed"; links to `#/repairs` (Module 09) |
| 12 | `benefits` / benefits | pearl | Two factual benefits (eight categories, optional repairs) and two marked "to be confirmed" (delivery; returns & warranty) that link to the information pages |
| 13 | `newsletter` / newsletter | carbon | Email field with validation. The service is **not connected**: it stores nothing, and both the form note and the result message say so |
| 14 | Footer | black | `components/footer/SiteFooter.jsx`, part of `MainLayout` on every page (see below) |

The page alternates dark and light bands and varies layout from section to section (index list, asymmetric grid, rail, split panels, tabs, list rows, ruled grid, type panel), so it is not a run of card grids.

## Footer

`config/footer.js` defines four link columns (Shop, Services, Support, Company), the legal links, the tagline and a preview notice. Since Module 10 it links the finished company, support and policy pages and shows confirmed contact details; see `docs/company-support.md`.

## Images

- `npm run images` (sharp) writes WebP variants of `public/images/*.png` at 480, 960 and 1440px plus the original width into `public/images/optimized/`, and a manifest at `src/generated/image-variants.json`. Re-run it after adding or changing an image; the tests fail if a content image has no variants.
- `ResponsiveImage` serves the variants with `srcset`/`sizes`, reserves space with width and height, and is lazy by default (the hero image is `priority`).
- All four renders are concept imagery: alt text starts with "Concept image" and the hero carries a visible caption. Missing photography uses `ImagePlaceholder` ("Product image to come"), never a stock photo.

## Motion

- `hooks/useReveal.js`: sections that start below the fold fade and rise in once (about 640ms). Content already on screen is never hidden, and nothing is hidden at all without IntersectionObserver, under `prefers-reduced-motion`, or in print.
- The hero slash draws in once. Hover motion is limited to arrows nudging and a slight image zoom on product cards. All of it stops under reduced motion.

## Accessibility

- Every section is a region labelled by its heading. Headings run h1 → h2 → h3 without skipping (the benefits strip has a visually hidden h2).
- Tabs follow the ARIA pattern with automatic activation: Left/Right, Home/End, and Tab into the panel.
- Rail buttons have names ("Next new arrivals"); keyboard focus on a card scrolls it into view.
- Newsletter errors are tied to the field with `aria-invalid` and `aria-describedby`, focus moves to the field, and the result is announced in a `role="status"` region.
- Touch targets in the hero index, chips and tabs are at least 44px.

## Editing content

1. Change copy, order, tones or product ids in `content/homepage.js`. Keep to confirmed facts: no prices, delivery promises, warranty terms or "best/cheapest" claims.
2. To add a section type, create the component in `components/home/`, register it in `registry.js` and add the type to `HOMEPAGE_SECTION_TYPES`.
3. Run `npm test`: content validation, image checks and copy guards run there.

## Content and data

Staff edit the homepage in the admin ([cms.md](cms.md)). `content/homepage.js` is the built-in version, used when the API can't be reached and in a sample build. The newsletter is not connected (`NEWSLETTER_CONNECTED`).
