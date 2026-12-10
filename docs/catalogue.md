# Product catalogue (Module 04)

This module adds the shop page (`#/shop`) and the category pages (`#/shop/:category[/:sub]`), built from the design system. The products come from `GET /products` (Module 17, see [integration.md](integration.md)). The development database holds a **sample catalogue** with placeholder brands (Brand A–H), sample LKR prices, stock and popularity. While the store setting says the records are samples, the page says so in a notice and every price carries the "Sample price" note. Search results (`#/search?q=`) use the same page, filters and sorting.

## Routes and URL parameters

The query string is the single source of truth. Every result set has a shareable URL.

```
#/shop                                   all products
#/shop/:category                         one of the eight categories
#/shop/:category/:sub                    sub-category or tag (for example 5g-phones)
  ?brand=brand-a,brand-b                 brands (OR)
  &availability=in-stock,low-stock       availability (OR)
  &storage=256-gb&ram=12-gb              category-specific spec filters (OR within a key)
  &min=50000&max=150000                  price range in LKR (whole numbers; reversed bounds are swapped)
  &sort=price-asc                        popular (default) | newest | price-asc | price-desc
  &view=list                             grid (default) | list
  &page=2                                12 per page; out-of-range pages are clamped
```

- Different filter groups combine with AND. Values within one group combine with OR.
- Defaults are left out of the URL.
- Unknown parameters, malformed values and values the catalogue does not know (for example `brand=bad`) are dropped. The page then replaces the URL with its canonical form, in this order: brand, availability, specs, min, max, sort, view, page. Values are sorted.
- Changing a filter, the sort or the price returns to page 1. Clearing all filters keeps the sort and the view.
- Unknown categories or sub-categories render the "not found" placeholder page.
- When only the query changes, the route hook keeps the current scroll position and focus. After a page change, focus moves to the results heading.

## Categories and spec filters (proposed; confirm with the owner)

| Category | Slug | Spec filters |
|---|---|---|
| Smartphones | `smartphones` | storage, ram, network, screen |
| Laptops | `laptops` | ram, storage, screen, graphics, os |
| Desktop computers | `desktop-computers` | form, ram, storage, graphics |
| Mobile accessories | `mobile-accessories` | connector, power |
| Computer accessories | `computer-accessories` | connection, compatibility |
| Gaming accessories | `gaming-accessories` | platform, connection |
| Audio devices | `audio-devices` | connection, noise, water |
| Storage and networking | `storage-networking` | capacity, interface, wifi |

The taxonomy is defined in `config/navigation.js`, and the facets and sort options in `config/catalogue.js`. The header, homepage, search and footer all use the same eight categories. Spec keys must not clash with `RESERVED_PARAMS`. A spec facet is hidden when every product in scope has the same value for it.

## Product data contract

Each product in `mocks/products.js` has these fields. The API returns the same shape:

```js
{
  id, slug, sku,              // stable identifiers
  name, category, subcategory, tags: [],   // category/subcategory are slugs
  brand,                      // brand slug
  price, compareAt, currency, // number | null, number | null, 'LKR'
  availability,               // 'in-stock' | 'low-stock' | 'out-of-stock'
  popularity, releasedAt,     // sort keys (number, ISO date)
  specs: { [specKey]: optionValue },
  variantAxes: [], variants: [],     // colour, storage …; see docs/product-details.md. Multi-variant products open quick view instead of quick add
  image, alt, keywords, isSample,
}
```

`services/productService.js#toCardProduct` turns a product into the card model. It adds display labels, links, `purchasable`, `quickAdd` (purchasable with a single variant) and badges. `detailHref` (= `href`) is the product page (`#/products/:slug`, Module 05); the card title links there, and quick view opens from the eye button. Quick view uses the shared `VariantSelector`, so price and stock follow the chosen variant.

The engine handles missing values safely:

- An unknown price shows "Price to be confirmed".
- Products without a price sort last.
- Such products are excluded once a price range filter is set.

## Service and response

`services/catalogueService.js`:

- `getCatalogue({ category, sub, query }, { signal })` is async. It rejects with `AbortError` when the signal aborts.
- `resolveCatalogue()` answers in a sample build. It runs `utils/catalogueFilters.js#queryCatalogue`, which applies the filters and computes the facets.

Response:

```js
{
  items,            // card products for this page
  total, scopeTotal, page, pageCount, pageSize, start, end,
  facets: { brands, availability, specs: [{ key, label, options }], price: { min, max } },
  categories,       // eight categories with product counts
  subcategories,    // sub-categories with at least one product
  state,            // sanitised filter state
  requestQuery,     // the query string this response answers
  query,            // its canonical form
  specKeys, isSample,
}
```

Facet counts are disjunctive: each group is counted with every other active filter applied but not its own. A count therefore shows how many results that option would give.

**Endpoint:** `GET /products?q=&category=&sub=&brand=&availability=&<spec>=&min=&max=&sort=&page=` returns the response above.

## Components (`components/catalogue/`)

| Component | Role |
|---|---|
| `CatalogueHeader`, `CategoryNav`, `SubcategoryNav` | Dark header band with breadcrumbs, the numbered category index (with counts) and sub-category chips |
| `FilterPanel` | Brand, price (applied on submit, validated), availability and spec groups. Used in the sticky sidebar from 1024 px and in the left drawer below that |
| `CatalogueToolbar`, `ActiveFilters` | Filters button with an active count, sort, grid/list toggle (`aria-pressed`), removable chips and "Clear all filters" |
| `CatalogueCard` | Grid and list layouts: wishlist, quick view, compare checkbox, stock status, spec summary, quick add (or "Choose options" / "Unavailable") |
| `QuickViewDialog` | Modal with the spec list. Options must be chosen before adding to the cart |
| `CompareTray` | Floating comparison tray. Since Module 06 it is rendered by `MainLayout` on every page and links to `#/compare` (the old `CompareDialog` was replaced by the comparison page, see `docs/compare-wishlist.md`) |
| `Pagination` | Real links, `aria-current`, prev/next. Page numbers are hidden below 768 px |

Page: `pages/CataloguePage.jsx`. Data hook: `hooks/useCatalogue.js`, which keeps the previous results while loading and aborts superseded requests. Styles: `styles/catalogue.css` (`ct-` prefix, tokens only, enforced by the design-system tests).

States:

- **Loading:** skeleton cards on the first load, a dimmed list on later loads.
- **Error:** an error state with "Try again" on the first load, or an inline alert with a retry link while earlier results stay visible.
- **No matches:** message with "Clear all filters".
- **Empty sub-category:** message with a link back to the category.
- **Live updates:** a `role="status"` region announces the new result count.

## Stores

| Store | Persistence | Notes |
|---|---|---|
| `wishlistStore` | `localStorage` `zeedat.wishlist.v2` | `{ productId, variantId, addedAt }` items (Module 06; v1 id arrays migrate). See `docs/compare-wishlist.md` |
| `cartStore` | `localStorage` `zeedat.cart.v2` | `{ key, productId, variantId, option, quantity }`, capped at 10 per line; v1 migrates. **No prices are stored**: every view re-prices from the catalogue and the server re-prices at checkout (Module 07, see `docs/cart-checkout.md`) |
| `compareStore` | `localStorage` `zeedat.compare.v2` | Up to 4 products from one compatible group (Module 06; the v1 session selection migrates). Adding a product from another group offers to start a new comparison |

`utils/persist.js` wraps storage in try/catch. Private windows and blocked storage fall back to in-memory state.

## Accessibility notes

- Filter groups are `<fieldset>` elements inside `<details>`.
- Counts are visible to sighted users and announced to screen readers.
- Toggle buttons use `aria-pressed`. The drawer and dialogs trap focus and return it on close.
- Absolutely positioned `.zd-visually-hidden` text inside a horizontal scroller needs a positioned ancestor (`position: relative` on the scroller's list). Without one, the hidden text widens the page and phones zoom out.

## Tests

- `tests/catalogue.test.js` has 20 tests. They cover:
  - the config and the sample-data contract
  - URL parsing, serialising and sanitising
  - filters, facets, sorting and pagination
  - the service response and abort
  - routes, LKR formatting
  - the cart, wishlist and compare stores
- A headless-browser check (103 assertions, kept outside the repo) covered:
  - rendering, URL sync, canonical URLs and focus
  - quick view, the cart, wishlist, comparison and the drawer
  - horizontal overflow at 1280, 1024, 820, 390 and 360 px

## Open decisions

- The real brand list, catalogue, prices, stock source and photography.
- Confirm the eight categories, their sub-categories and the spec facets. Consoles, games and tablets were dropped from the taxonomy.
