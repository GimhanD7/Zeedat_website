# ZEEDAT architecture

Project rules live in `/CLAUDE.md`. This document records the current implementation, the target architecture, and the module roadmap. Sections marked **Proposed** await approval; move them to **Approved** when the owner signs off.

## Current implementation (verified 2026-12-05)

### Frontend (`frontend/`)

- React 19 + Vite 7, JSX. `main.jsx` loads fonts and `global.css`, then mounts `App.jsx`.
- `App.jsx` owns category, search and route state. Routing is hash-based: `hooks/useStorefrontRoute.js` + `utils/routes.js` (`readRoute`, href builders) map `#/products/:id` to `ProductDetailsPage`, unbuilt routes (`#/shop/...`, `#/brands`, `#/search`, `#/cart`, `#/wishlist`, `#/repairs`, `#/account`) to `PlaceholderPage`; other hashes are in-page anchors on `HomePage`.
- Layout: `layouts/MainLayout.jsx`. Navigation (Module 02): `components/navigation/` (`Header`, `MegaMenu`, `SearchBar`, `MobileMenu`, `AccountMenu`, `MobileBottomNav`, …), `config/navigation.js`, `services/searchService.js`, stores for recent searches, cart/wishlist counts and drawer state. See `docs/navigation.md`.
- Legacy components still used by the homepage and product page: `Brand` (footer), `Footer`, `Icon`, `ProductCard`, `ProductDialog`, `ProductImageViewer`. `global.css` still holds the old header rules (`.site-header`, `.desktop-nav`, …), which are now unused. Remove them when the homepage is rebuilt.
- Data: `services/catalog.js` (four illustrative products, filter function), `services/productDetails.js` (category spec templates, all commercial values `null`), `services/api.js` (fetch-based health helper).
- Styles: `styles/tokens.css` (all design tokens), `design-system.css` (`zd-` components), `tailwind.css` (`tw:` utilities, no preflight), `global.css`, `product-details.css`.
- Design system: `components/ui/`, `store/toastStore.js`, `utils/{cx,formatPrice,gridSpan}.js`, showcase in `design-system/` + `src/design-system/` (dev only), samples in `mocks/designSystemSamples.js`.
- Styles also include `navigation.css` (header, menus, bottom nav, placeholder pages).
- Tests: `tests/product-exploration.test.js`, `tests/design-system.test.js`, `tests/navigation.test.js`; 22 tests, `node --test`.

### Backend (`backend/`)

- `public/index.php` front controller dispatches the `routes/api.php` map (exact path + method), returns JSON 404/405, hides internals on 500.
- `config/bootstrap.php` minimal dotenv reader; `config/database.php` lazy PDO factory (exceptions, assoc fetch, native prepares, utf8mb4).
- Only route: `GET /api/health`.

### Database (`database/`)

Empty `migrations/`, `schema/`, `seeds/`. No tables. See `database/README.md`.

## Target architecture (Proposed)

### Frontend

```text
frontend/src/
  app/            router definition, providers, route-level error boundary
  pages/          route components (thin; compose features)
  features/       catalog/, cart/, account/, repairs/, checkout/ — each with components, hooks, store slice
  components/ui/  design-system primitives (Button, Container, Section, Badge, Price, Field, Dialog)
  components/     shared composites (Header, Footer, ProductCard, Brand)
  services/       Axios client + one module per API resource; sole boundary to the backend
  mocks/          illustrative data, used only when VITE_USE_MOCKS=true
  store/          Zustand stores (cart persisted to localStorage; UI state)
  styles/         tokens.css (source of truth), Tailwind entry, custom CSS
  admin/          separate route tree, lazy-loaded
```

- Routing: React Router with path URLs (`/`, `/shop/:category`, `/products/:slug`, `/cart`, `/repairs`, ...). Apache `.htaccess` rewrites unknown paths to `index.html`; `/api/*` goes to PHP. Existing `#/products/:id` links should redirect to the new paths.
- Styling: Tailwind v4 via `@tailwindcss/vite`; `@theme` maps colours and fonts to the CSS variables in `tokens.css`. Existing custom CSS is kept and migrated only when a module touches it.
- State: server data fetched through `services/` (Axios instance with base URL from `VITE_API_BASE_URL`, timeout, normalised errors); client state in Zustand.
- Mock/production separation: service functions choose mock or API source from one flag; components never import mocks directly.
- Icons: Lucide React replaces `Icon.jsx` incrementally. Motion: page/section reveals and drawer transitions only, disabled under reduced motion.

### Backend

```text
backend/
  public/         index.php + .htaccess (only web-exposed directory)
  routes/         route map, gains path parameters (e.g. /api/products/{slug})
  controllers/    HTTP input/output only
  services/       business rules
  models/         PDO data access, prepared statements only
  middleware/     CORS (configured origin), JSON body parsing, auth, rate limiting
  utils/          responses, validation
```

- JSON envelope: `{ "data": ... }` on success, `{ "error": { "code", "message" } }` on failure; list endpoints add `meta` for pagination.
- Auth (when needed): server-side PHP sessions with HttpOnly, Secure, SameSite cookies and CSRF tokens; passwords with `password_hash`.

### Database

MySQL 8 in production (to be confirmed with the host), MariaDB 10.4 locally via XAMPP; SQL must run on both. Plain ordered `.sql` migrations with a small PHP runner, decided in the database module. Core entities, to be detailed then: categories, brands, products, product_variants, product_images, specifications, customers, carts, orders, order_items, repair_requests, admin_users.

### Deployment (cPanel/Apache)

`frontend/dist/` is uploaded to `public_html/`; the API is deployed so only `backend/public` is web-accessible (subdomain or `public_html/api` pointing to it), with `.env` outside the web root. HTTPS required.

## Module roadmap (Proposed)

| # | Module | Scope |
|---|--------|-------|
| 0 | Foundation | Install Tailwind, React Router, Zustand, Axios, Lucide, Motion; app/router shell; Axios client; mock flag; `.htaccess`; no visual redesign |
| 1 | Design system | **Done (2026-12-05).** Tokens, 12-column grid, UI components, dev-only showcase. See `docs/design-system.md` |
| 2 | Header & navigation | **Done (2026-12-05).** Announcement, sticky header, mega menu, smart search, account, wishlist/cart counts, mobile menu, search drawer, bottom nav. Footer not yet rebuilt. See `docs/navigation.md` |
| 3 | Home page | Campaign hero, category entry points, featured collections, repair service promo |
| 4 | Catalog listing | Category pages, filters, sorting, search results, empty/loading/error states |
| 5 | Product details | Gallery, variants, specifications, null-safe price/availability |
| 6 | Cart | Zustand cart store, persisted; cart drawer and page |
| 7 | Database | Schema, migrations, synthetic seeds |
| 8 | Catalog API | Read endpoints for categories/products; frontend switches from mocks |
| 9 | Repair services | Service information and repair request form + API |
| 10 | Accounts | Registration, sign-in, profile |
| 11 | Checkout and orders | Requires business decisions: payment provider, delivery, policies |
| 12 | Admin | Catalog, orders and repair management |
| 13 | Production deployment | cPanel build, hardening, image optimisation, SEO, analytics |

## Open decisions (need owner input)

- Payment provider, delivery areas/fees, returns and warranty policies (none may be invented).
- Real product catalogue, photography and pricing source.
- Production host versions (PHP, MySQL vs MariaDB) and API domain layout.
- Whether repair bookings need accounts or accept guest submissions.
