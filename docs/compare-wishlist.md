# Product comparison and wishlist (Module 06)

Guest shoppers can compare up to four compatible products side by side and keep a wishlist. Both lists are saved on the device and the wishlist is saved to the account of a signed-in customer (Module 17).

## Routes

| Route | Page | Notes |
|---|---|---|
| `#/compare` | `pages/ComparePage.jsx` | React Router `<Route path="/compare">`. Link with `compareHref()` |
| `#/wishlist` | `pages/WishlistPage.jsx` | React Router `<Route path="/wishlist">`. Link with `wishlistHref()` |

`readRoute()` also returns `{ type: 'compare' }` and `{ type: 'wishlist' }`, so the layout and the bottom navigation know the current page.

## Files

| Area | Files |
|---|---|
| Config | `config/compare.js`: `MAX_COMPARE` (4), `MIN_COMPARE` (2), compatibility groups |
| Shared list shape | `utils/savedList.js` |
| Comparison engine | `utils/compare.js`: `buildComparison`, `onlyDifferences`, `priceSummary` |
| Stores | `store/compareStore.js`, `store/wishlistStore.js` |
| Account sync | `services/accountSync.js` |
| Product lookup | `services/productService.js` `loadComparableProducts(group, { exclude })` |
| Components | `components/compare/` (`CompareTable`, `ComparePicker`, `CompareThumb`), `components/wishlist/WishlistItem.jsx`, `components/catalogue/CompareTray.jsx` (global tray) |
| Actions | `components/catalogue/productActions.js`: `toggleCompare`, `toggleWishlist(product, { variant })`, `removeFromWishlist` (with Undo), `moveWishlistItemToCart` |
| Styles | `styles/compare.css` (`cw-` prefix; the tray keeps its `ct-tray` classes). Tokens only, tested like the other module sheets |

## Compatibility

- Products are compatible when they share a **comparison group**.
- By default each category is its own group, because each category has its own specification template (`config/productDetail.js` `SPEC_TEMPLATES`). Phones compare with phones, laptops with laptops.
- To let two categories compare together, map them to one group in `COMPARE_GROUP_OF` and give the group a label in `COMPARE_GROUP_LABELS`. Their template rows are then shown as a union, with "Not listed" where a row does not apply.
- Ticking Compare on a product from another group does not add it. A toast offers "Start a new comparison" instead.

## Comparison table

- **Rows** come only from structured data:
  - **Summary**: price and availability.
  - **Specification groups**: from the category template through `buildSpecGroups`.
  - Option axes (colour, storage, capacity …) list every option the product is offered in, for example "256 GB, 512 GB".
  - The price is the default variant's price. It is labelled "From" when options are priced differently, and carries the "Sample price" note.
- **Cell states**:
  - text value
  - "To be confirmed": the row applies, but the value is unknown (`null`)
  - "Not listed": the row does not apply to that product
- **Differences**:
  - A row differs when its normalised values are not all equal (case and spacing ignored). "To be confirmed" and "Not listed" count as values.
  - A single product never differs.
  - Differing rows get the `--color-highlight` tint, a carbon edge on the label, and a visible "Differs" tag, so colour is never the only cue.
  - "Highlight differences" (on by default) toggles the marking.
  - "Show only differences" hides matching rows and empty groups. The status line counts them ("7 of 18 rows differ") and the table caption announces the filter.
- **No scores, ratings, rankings or "best" labels** are calculated or shown. A unit test checks the row labels and the browser check scans the page.
- **Columns**:
  - Products appear in selection order.
  - Each column has Replace and Remove.
  - **Replace** opens the product picker, which lists the same group only and excludes products already compared. The new product takes the same column, and focus returns to that column.
  - **Remove** shows a toast with Undo, which puts the product back in its old column. Focus moves to the table.
  - While fewer than four products are selected, an "Add a product" column opens the same picker.
- **Actions row**:
  - "Add to cart" for single-option products.
  - "Choose options" (link to the product page) for products with options.
  - "View product" for products that can't be ordered.
  - Save to wishlist.
- **Responsive and accessible**:
  - The table scrolls sideways inside a focusable region (`role="region"`, labelled by its caption).
  - The label column is sticky, so every value keeps its row name. Below 1024px a hint says to scroll sideways.
  - Column headers use `scope="col"`, row labels `scope="row"`, and group headings `scope="colgroup"`.
- **Empty state**: links to Smartphones, Laptops and all products.

## Floating tray

- `CompareTray` is rendered by `MainLayout` on every page except `#/compare`, once a product is selected.
- It lists the selection (thumbnails from 768px) with remove buttons, Clear, and "Compare now". "Compare now" links to `#/compare` and is enabled from two products.
- Position:
  - Phones: above the bottom navigation.
  - Below 1024px on a product page, the sticky purchase bar takes the bottom edge and the tray is hidden.
  - From 1024px it shows again.
- Toasts stack above the tray.

## Wishlist page

- Items are listed newest first.
- Each item shows the brand, the name (linking to the saved option), and the price and stock of the saved option (or the default option when none was chosen).
- Products with options get one native `<select>` per axis. Out-of-stock options are labelled. A change is saved to the item (`variantId`).
- Actions per item:
  - **Move to cart**: adds the chosen option, removes the item from the wishlist and confirms with a toast. It is disabled, with a reason, when the option can't be ordered.
  - **Compare**: checkbox.
  - **Remove**: toast with Undo, which restores the item in place.
- "Clear wishlist" also offers Undo.
- Saved ids that are no longer in the catalogue are counted in a note with a "Remove them" button.
- The product page's Save button stores the selected variant; catalogue cards and quick view save without an option.

## Storage

Both lists use the shared item shape `{ productId, variantId | null, addedAt }` and **never store prices or stock**. Every page reads those from the catalogue on each visit.

| Store | Key (`localStorage`) | Stored shape | Migration |
|---|---|---|---|
| `compareStore` | `zeedat.compare.v2` | `{ version: 2, group, items, updatedAt }`, max 4, one group | From `sessionStorage` `zeedat.compare.v1` (`{ category, productIds }`) on first load |
| `wishlistStore` | `zeedat.wishlist.v2` | `{ version: 2, items, updatedAt }`, max 100 (oldest drop first) | From `zeedat.wishlist.v1` (id array) on first load |

- Components keep using `state.productIds` (derived from `items`), `selectWishlistCount`, `useWishlisted` and `useCompared`.
- The old v1 keys are left in place. They are ignored once a v2 key exists.
- `compareSnapshot` and `wishlistSnapshot` return the stored form.
- `hydrate(value)` replaces a list after it has been cleaned.

## Account

The wishlist joins the account at sign-in and is saved with each change (rules in [integration.md](integration.md)). The comparison stays in the browser, because a selection is short-lived and must stay within one group.

## Tests

- `tests/compare-wishlist.test.js` (13 tests) covers:
  - item cleaning and v1 migration
  - compatibility groups
  - compare store: add, replace, restore and snapshot
  - wishlist store: variants, restore and limits
  - comparison rows, differences, option listing, "not listed" handling and the no-scores check
  - the comparable-products service
  - routes
  - the global tray
- `tests/design-system.test.js` now includes `compare.css` in the token rules, and checks AA contrast on the highlight tint.
- Browser check (headless Edge, 1280px and 390px):
  - Selecting from the catalogue, the tray, and the compare page.
  - Differences, show only differences, the highlight toggle.
  - Replace keeps the column and focus; remove with Undo; adding through the slot.
  - Reload persistence, the other-category refusal, and the product page compare checkbox.
  - Wishlist: variant saving, option change, remove with Undo, move to cart, v1 migration.
  - Phones: no page overflow, the sticky label column, the tray and sticky bar interplay.
  - No console errors.
