# Product details page (Module 05)

Every catalogue product has a page at `#/products/:productSlug`, matched by React Router. The page covers:

- gallery with thumbnails and zoom
- brand, SKU, variant price and stock
- variant choice (colour, storage, configuration, capacity, length)
- quantity, add to cart, buy now and wishlist
- WhatsApp inquiry
- description, specification table, warranty and delivery
- compatible accessories, related products and recently viewed
- a sticky purchase bar on phones and tablets

All data in the development database is the **sample catalogue**. Names, brands (Brand A–H), prices, variant prices, stock, sample promotions and images are placeholders. The page says so in a notice, and every price carries "Sample price".

## Routing

- **Router:** `react-router` 7 with `HashRouter` (`main.jsx`).
  - Existing `#/` URLs keep working.
  - The static cPanel build needs no rewrite rules.
- **Routes:**
  - `App.jsx` declares `<Route path="/products/:productSlug">`. `ProductRoute` reads `useParams()` and keys the page by slug.
  - Every other path still goes through `readRoute()` in a catch-all route. Later modules can move their pages to `<Route>`s one at a time.
- **Variant in the URL:** `?variant=<variant id>`, e.g. `#/products/android-smartphone-6-7-inch-display?variant=s-001-graphite-512-gb`.
  - Choosing an option updates it with `setSearchParams(…, { replace: true })`. Shared links therefore open the same option, and the back button doesn't step through every option.
  - The default variant has no parameter.
  - An unknown id is removed from the URL.
- **Links:** build them with `productHref(slug, { variant })` from `utils/routes.js`. `readRoute` returns `{ type: 'product', slug, variant }`.
- **Scroll and focus:** `useStorefrontRoute` now re-renders on React Router navigation too. It skips scroll-to-top whenever only the query changes, on any route. The page focuses its `h1` once the product has loaded.
- **Path URLs:** moving to path URLs (`BrowserRouter`) later needs `.htaccess` fallback rules and new href builders in `utils/routes.js`. That belongs to the deployment work.

## Data contract

`GET /products/{slug}` returns this shape, with the related products and accessories (`mocks/productDetails.js` builds it in a sample build):

```js
{
  // catalogue fields (docs/catalogue.md): id, slug, sku, name, category, subcategory, brand, specs, …
  variantAxes: [{ key: 'colour' | 'storage' | 'configuration' | 'capacity' | 'length', label, options: [{ value, label }] }],
  variants: [{ id, sku, options: { [axisKey]: value }, specs: { ram?, storage?, capacity? }, price, compareAt, currency, availability }],
  gallery: [{ id, src | null, alt, label }],   // no src = labelled placeholder
  description: string,                          // sample: built from name, brand and options only
  highlights: string[],                         // facet labels, e.g. "8 GB RAM"
  details: { processor?, battery?, … },         // unverified values: absent → "To be confirmed"
  warranty: string | null,
}
```

Rules, all enforced by `tests/product-details.test.js`:

- **Variants:**
  - There is one variant per combination of axis options. Ids and SKUs are unique, and each SKU extends the product SKU.
  - The default (first) variant is the cheapest.
- **Catalogue fields:**
  - The product's `price` and `compareAt` are those of the default variant.
  - Its `availability` is the best availability among its variants.
  - This keeps catalogue cards, filters and sorting consistent with the page.
- **Promotions:** a promotion is a `compareAt` higher than `price`. Sample promotions exist only on products the homepage does not feature (tested), because offers appear on the homepage only when confirmed.
- **Unverified facts:** `details` is empty and `warranty` is null for every sample product. Nothing about real specifications or warranty is invented.

The service (`services/productService.js`) provides:

| Function | Returns |
|---|---|
| `getProductDetail(slug, { signal })` | `{ product, related, accessories }`, or `null`. Rejects with `AbortError` |
| `related` | Up to 4 from the same category. Orderable products come first, then those sharing the sub-category or tags, then by popularity |
| `accessories` | Up to 4 orderable products from the categories and sub-categories listed in `ACCESSORY_SOURCES`, one per sub-category |

## Configuration (`config/productDetail.js`, proposed)

- **`VARIANT_AXES`:** the axis labels and their display order.
- **`SPEC_TEMPLATES`:** the specification groups and rows for each category. Components never name a specification; a test checks this.
  - Each row has a `source`:
    - `brand`
    - `facet`: the catalogue filter value. The selected variant's value comes first, and the row is hidden when the product has no value.
    - `axis`: the selected option. The row is hidden without that axis.
    - `detail`: shows "To be confirmed" when null.
  - `only` and `except` limit a row to, or exclude it from, specific sub-categories. For example, a PC case gets no "Processor" row.
- **`ACCESSORY_SOURCES`:** the accessory pairings for smartphones, laptops, desktops, gaming and audio. Categories without an entry show no accessories section.
- **`PURCHASE_POLICIES`:** delivery and warranty wording, both `null` until the owner approves text. The page says "To be confirmed" and links to the `#/info/delivery` and `#/info/returns-warranty` pages.
- **`config/contact.js`:** `WHATSAPP_NUMBER` comes from `VITE_WHATSAPP_NUMBER` (see `frontend/.env.example`).
  - The value is digits only, in international format.
  - While it is empty, the page shows "WhatsApp product inquiries: contact number to be confirmed".
  - Once set, the page builds a `wa.me` link with the product name, chosen option, SKU and page URL (`utils/whatsapp.js`).

## Components (`components/product/`)

| Component | Role |
|---|---|
| `ProductGallery` | Main stage, previous/next, thumbnails (`aria-current`), arrow keys, touch swipe. With a fine pointer the image magnifies under the cursor; activating it opens `ImageZoomDialog` |
| `ImageZoomDialog` | Full-screen `Drawer`. "Zoom in" (or a click on the image) shows the image at 2.5× inside a focusable scroll viewport; pan with scroll, touch or arrow keys |
| `PurchasePanel` | Brand and category links, `h1`, SKU, price and promotion badge, stock, variants, quantity, Add to cart / Buy now / Save, WhatsApp, delivery and warranty summary. Price and stock sit in a polite live region |
| `VariantSelector` | One native radio group per axis, so arrow keys move between options. Out-of-stock options are marked. An option that doesn't exist with the current choices moves the selection to the closest real variant. Also used by quick view |
| `QuantitySelector` | Stepper plus typed field, clamped to 1–10 (the cart line limit) |
| `SpecificationTable` | One table, with a `tbody` per group and `scope="rowgroup"` headers |
| `ProductRail` | Titled product-card row. Scrolls sideways on phones, 3 columns at 768px, 4 at 1024px |
| `StickyPurchaseBar` | Below 1024px, appears once the purchase actions scroll under the header. Sits above the phone bottom navigation; toasts move up with it |

Page: `pages/ProductDetailsPage.jsx`. Hook: `hooks/useProductDetail.js`. Utilities: `utils/variants.js` (`findVariant`, `selectOption`, `axisOptionStates`, `variantLabel`, `isVariantPurchasable`) and `utils/productSpecs.js` (`buildSpecGroups`). Styles: `styles/product.css` (`pd-` prefix, tokens only, covered by the design-system stylesheet tests).

## Purchase rules

- **When ordering is blocked:** a variant can be ordered only with a known price and an in-stock or low-stock status. Otherwise:
  - the quantity, Add to cart, Buy now and sticky-bar buttons are disabled
  - a note says why ("This option is out of stock. Choose another option above, or ask us about it.")
- **Cart lines:** stored per variant: `{ productId, variantId, option: 'Graphite · 256 GB', quantity }`. Prices are never stored.
- **Buy now:** adds the selected quantity, then navigates to `#/cart` with `useNavigate`. The cart page arrives in Module 06; checkout depends on policy and payment decisions.
- **Recently viewed:** product ids in `localStorage` (`zeedat.recently-viewed.v1`, at most 12, most recent first). The page shows up to 4 of the previously viewed products.
- **Quick view and quick add:**
  - Quick view in the catalogue uses the same variant selector, follows the chosen variant's price and stock, and links to the full page.
  - Quick add on cards only works for single-variant products.

## Tests

- `tests/product-details.test.js` (14 tests) covers:
  - the variant data contract
  - that nothing is invented (details, warranty, policies)
  - variant lookup and closest-variant selection
  - purchasability
  - tier prices and promotions
  - specification building, including variant-specific values and hidden rows
  - that no specification names appear in components
  - service lookup and abort, related products and accessories
  - cart variant lines, recently viewed, WhatsApp links
- `tests/product-exploration.test.js` now covers product routes, including `?variant=`.
- Browser check (headless Edge, 81 assertions, kept outside the repo) covered:
  - load, focus and title
  - gallery buttons, thumbnails, arrow keys, hover magnifier, and the zoom view with keyboard panning and focus return
  - variant URL sync without scroll jumps, and deep links
  - unknown variants and disabled purchase for unavailable variants
  - quantity clamping, cart and wishlist, Buy now
  - section navigation, rails, recently viewed
  - promotion, single-variant, out-of-stock and not-found states
  - quick view variants
  - homepage and catalogue links
  - the phone sticky bar and toast stacking
  - no horizontal overflow at 1280, 1024, 820, 390 and 360px
  - reduced motion and console errors

## Open decisions

- Real product data: specifications, descriptions, photography (several angles per product), variant prices and stock source.
- The WhatsApp business number, and whether inquiries should go elsewhere (e.g. a contact form).
- Warranty and delivery wording per product or category.
- Accessory pairings: confirm `ACCESSORY_SOURCES`, or replace them with explicit compatibility data from the catalogue.
- Whether catalogue filters should match variant values. Today a phone with a 512 GB option is filtered by its base 256 GB value.
