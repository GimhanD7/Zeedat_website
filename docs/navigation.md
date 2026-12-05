# ZEEDAT header and navigation (Module 02)

Global shell for every storefront page: announcement bar, sticky header, department mega menu, smart search, account dropdown, wishlist and cart shortcuts, mobile menu, mobile search and phone bottom navigation. No backend calls: search suggestions come from a sample index behind a service function.

## Components

| Component | File | Role |
|-----------|------|------|
| `MainLayout` | `src/layouts/MainLayout.jsx` | Skip link, announcement, header, `<main id="main">`, footer, bottom nav, toasts. Props: `routeType`, `onCategory` (legacy footer) |
| `Header` | `src/components/navigation/Header.jsx` | Sticky bar; owns the mobile menu and mobile search drawers |
| `MegaMenu` | `MegaMenu.jsx` | Desktop department bar and panels (five departments + Brands) and the Repair services link |
| `SearchBar` | `SearchBar.jsx` | Combobox with live suggestions and recent searches. `variant="popover"` (header) or `"inline"` (mobile drawer) |
| `MobileMenu` | `MobileMenu.jsx` | Left drawer with expandable departments, brands, shortcuts and account actions |
| `AccountMenu` | `AccountMenu.jsx` | Signed-out account dropdown (desktop) |
| `MobileBottomNav` | `MobileBottomNav.jsx` | Phone bar: Home, Shop, Search, Wishlist, Account |
| `AnnouncementBar`, `Logo`, `CartLink`, `WishlistLink` | same folder | Supporting pieces |

## Responsive behaviour

| Width | Header |
|-------|--------|
| < 768px (phone) | Menu · centred logo · search button · cart. Bottom bar adds Home, Shop, Search, Wishlist, Account. Search opens a full-screen drawer |
| 768–1023px (tablet) | Menu · logo · inline search · wishlist · cart. No mega bar or bottom bar |
| ≥ 1024px (desktop) | Logo · search · account · wishlist · cart, with the department bar below |

The announcement bar scrolls away; the header stays pinned (`position: sticky`) and gains a subtle shadow once the page scrolls.

## Keyboard and screen-reader support

- **Mega menu:** each department is a disclosure button (`aria-expanded`, `aria-controls`). Enter/Space toggles; ArrowDown opens and moves into the panel; Left/Right move between departments (switching the open panel); Escape closes and returns focus; tabbing out closes. Hover opens after a 120ms intent delay and closes 250ms after the pointer leaves.
- **Search:** ARIA 1.2 combobox with a grouped listbox. Up/Down move through suggestions (`aria-activedescendant`); Enter opens the highlighted suggestion or, with none highlighted, searches the typed text; Escape closes the list, then clears the text. A polite live region announces how many suggestions are available.
- **Account dropdown:** disclosure; Up/Down move between items; Escape closes and returns focus; outside click and focus loss close it.
- **Drawers:** native `<dialog>` from the design system (focus containment, Escape, focus return). Following any link closes menus and drawers.
- **Skip link** focuses `<main>` directly, so it no longer changes the hash route. This fixes a bug in the previous layout where it reloaded the homepage from other pages.
- After route changes the page `<h1>` receives focus.

## Data and integration points

| Concern | Source | Replace with |
|---------|--------|--------------|
| Department taxonomy | `src/config/navigation.js` (**proposed**, confirm with the catalogue) | Keep as config or load from the categories API |
| Brands | `src/mocks/brands.js` (**placeholder**, labelled in the UI) | Brands API |
| Search suggestions | `src/services/searchService.js` → `src/mocks/searchIndex.js` (generic sample products, no prices or stock) | Same function signature calling the search API; set `SEARCH_USES_SAMPLE_DATA` to false |
| Recent searches | `src/store/recentSearchStore.js` (localStorage `zeedat-recent-searches`, max 6) | — |
| Cart / wishlist counts | `src/store/cartStore.js`, `wishlistStore.js` (start empty) | Extended by the Cart and product modules |
| Drawer open state | `src/store/navigationStore.js` | — |
| Announcement | `announcement` in `config/navigation.js`; dismissal stored per message `id` | CMS later if needed |

## Routes

Links use hash routes built by `src/utils/routes.js` so that the later move to React Router is a one-file change:

`#/` home · `#/shop/:department[/:sub]` · `#/brands[/:brand]` · `#/search?q=` · `#/cart` · `#/wishlist` · `#/repairs` · `#/account[/:section]` · `#/products/:id` (existing).

Pages that later modules will build show `PlaceholderPage` (breadcrumbs, heading, “on its way” message). Unknown or malformed routes show a not-found state.

## Tests

- `tests/navigation.test.js`: taxonomy shape, every navigation link round-trips through the router, search ranking, abortable suggestions, recent-search rules, slugs.
- Browser checks (headless Edge via the DevTools protocol, 74 assertions) covered desktop, tablet and phone behaviour, keyboard paths, hover intent, sticky header, counts, drawers, regressions on the homepage and product page, and console errors. The script lives outside the repo; repeat it when changing navigation.
