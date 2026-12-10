# ZEEDAT header and navigation (Module 02)

Global shell for every storefront page: announcement bar, sticky header, category mega menu, smart search, account dropdown, wishlist and cart shortcuts, mobile menu, mobile search and phone bottom navigation. Menus, brands and announcement come from the API at start-up (`GET /site`), and suggestions from `GET /search`.

## Components

| Component | File | Role |
|-----------|------|------|
| `MainLayout` | `src/layouts/MainLayout.jsx` | Skip link, announcement, header, `<main id="main">`, site footer (Module 03), bottom nav, toasts. Prop: `routeType` |
| `Header` | `src/components/navigation/Header.jsx` | Sticky bar; owns the mobile menu and mobile search drawers |
| `MegaMenu` | `MegaMenu.jsx` | Desktop category bar and panels (eight categories + Brands) and the Repair services link. `BarLabel` splits long names over two balanced lines; below 1280px the items tighten and drop their chevrons so all ten fit at 1024px. Categories without a photo show a solid `DiagonalAccent` in the feature slot |
| `SearchBar` | `SearchBar.jsx` | Combobox with live suggestions and recent searches. `variant="popover"` (header) or `"inline"` (mobile drawer) |
| `MobileMenu` | `MobileMenu.jsx` | Left drawer with expandable categories, brands, shortcuts and account actions |
| `AccountMenu` | `AccountMenu.jsx` | Signed-out account dropdown (desktop) |
| `MobileBottomNav` | `MobileBottomNav.jsx` | Phone bar: Home, Shop, Search, Wishlist, Account |
| `AnnouncementBar`, `Logo`, `CartLink`, `WishlistLink` | same folder | Supporting pieces |

Since Module 07 `CartLink` is a button that opens the mini cart drawer (`aria-haspopup="dialog"`). Since Module 08 `AccountMenu` and `MobileMenu` show the signed-in state (greeting, My account, Sign out) from `store/authStore.js`; account links point at the dashboard routes (`settings` now opens Profile).

## Responsive behaviour

| Width | Header |
|-------|--------|
| < 768px (phone) | Menu · centred logo · search button · cart. Bottom bar adds Home, Shop, Search, Wishlist, Account. Search opens a full-screen drawer |
| 768–1023px (tablet) | Menu · logo · inline search · wishlist · cart. No mega bar or bottom bar |
| ≥ 1024px (desktop) | Logo · search · account · wishlist · cart, with the category bar below |

The announcement bar scrolls away; the header stays pinned (`position: sticky`) and gains a subtle shadow once the page scrolls.

## Keyboard and screen-reader support

- **Mega menu:** each category is a disclosure button (`aria-expanded`, `aria-controls`). Enter/Space toggles; ArrowDown opens and moves into the panel; Left/Right move between categories (switching the open panel); Escape closes and returns focus; tabbing out closes. Hover opens after a 120ms intent delay and closes 250ms after the pointer leaves.
- **Search:** ARIA 1.2 combobox with a grouped listbox. Up/Down move through suggestions (`aria-activedescendant`); Enter opens the highlighted suggestion or, with none highlighted, searches the typed text; Escape closes the list, then clears the text. A polite live region announces how many suggestions are available.
- **Account dropdown:** disclosure; Up/Down move between items; Escape closes and returns focus; outside click and focus loss close it.
- **Drawers:** native `<dialog>` from the design system (focus containment, Escape, focus return). Following any link closes menus and drawers.
- **Skip link** focuses `<main>` directly, so it no longer changes the hash route. This fixes a bug in the previous layout where it reloaded the homepage from other pages.
- After route changes the page `<h1>` receives focus.

## Data and integration points

| Concern | Source | Notes |
|---------|--------|--------------|
| Category taxonomy | `src/config/navigation.js` (**proposed**: eight categories, shared with the catalogue, homepage and footer; see `docs/catalogue.md`) | Built-in version. `applyCategories()` replaces it with the store's categories |
| Brands | `siteStore` `brands` | Labelled as samples while the store setting says so |
| Search suggestions | `src/services/searchService.js` | `GET /search`. Enter opens the results page, `#/search?q=` |
| Recent searches | `src/store/recentSearchStore.js` (localStorage `zeedat-recent-searches`, max 6) | — |
| Cart / wishlist counts | `src/store/cartStore.js`, `wishlistStore.js` (saved in the browser, and in the account when signed in) | See [integration.md](integration.md) |
| Drawer open state | `src/store/navigationStore.js` | — |
| Announcement | `siteStore`; a closed bar returns when the message changes | Edited in the admin, see [cms.md](cms.md) |

## Routes

Links use hash routes built by `src/utils/routes.js`. React Router (`HashRouter`, Module 05) matches the product route; the others still resolve through `readRoute()`, so the later move to path URLs is a change to `routes.js`:

`#/` home · `#/shop` (all products) · `#/shop/:category[/:sub]` (Module 04, with filter query parameters) · `#/brands[/:brand]` · `#/search?q=` · `#/cart` · `#/wishlist` (Module 06) · `#/compare` (Module 06) · `#/repairs` and `#/repairs/...` (Module 09, see `docs/care.md`) · `#/account[/:section]` · `#/info/:slug` (footer information pages) · `#/products/:productSlug[?variant=id]` (Module 05). `#care`-style hashes are homepage anchors.

Unknown or malformed routes show a not-found state (`PlaceholderPage`).

## Tests

- `tests/navigation.test.js`: taxonomy shape, every navigation link round-trips through the router, search ranking, abortable suggestions, recent-search rules, slugs.
- Browser checks (headless Edge via the DevTools protocol, 74 assertions) covered desktop, tablet and phone behaviour, keyboard paths, hover intent, sticky header, counts, drawers, regressions on the homepage and product page, and console errors. The script lives outside the repo; repeat it when changing navigation.
