# CLAUDE.md — ZEEDAT

Standing instructions for any agent working in this repository. Read this file, then `docs/architecture.md`, before changing anything.

## Role and project

Act as senior full-stack developer, UI/UX designer and software architect for **ZEEDAT — Connecting You, Always.**
Business: smartphones, computers, mobile accessories, computer accessories, gaming products, and optional repair services.

## Tech stack

- Frontend: React (JSX, not TypeScript) + Vite, Tailwind CSS plus custom CSS, React Router, Zustand, Axios, Lucide React, Motion (only where motion adds meaning).
- Backend: PHP 8.x REST API, MySQL via PDO with prepared statements only.
- Deployment: Apache on cPanel (`.htaccess` rewrites, no Node at runtime; ship the Vite `dist/` build as static files).

Motion is not installed: nothing needed it so far. Add a library only when a module needs it.

## Brand

- Logo: `frontend/public/logo/zeedat-original.png`. Use it unmodified: no recolouring, cropping, redrawing, filters or stretched aspect ratio.
- Palette (single source: `frontend/src/styles/tokens.css`; Tailwind theme must reference these, never duplicate hex values):
  Black `#000000`, Carbon `#141414`, Yellow `#F5DD35`, Amber `#F5B82E`, Orange `#F4512D`, White `#FFFFFF`, Pearl `#FAFAF5`, Silver `#B9BABD`.
- Type: Barlow Condensed for headings, Manrope for body, both self-hosted via Fontsource.

## Design direction: Premium Industrial Tech

- Original retail experience: editorial typography, intentional asymmetry, clean grids, generous whitespace, restrained motion, realistic product photography.
- Black/Carbon for campaign sections; White/Pearl for shopping areas.
- Yellow = primary actions. Orange = promotions only, used sparingly.
- Avoid: excessive gradients, glassmorphism, glow effects, oversized rounded cards, generic AI marketing copy, repetitive section layouts, copying any specific retailer's look.
- Respect `prefers-reduced-motion`; motion must never gate content.

## Development rules

1. Inspect existing files before editing. Preserve working code; do not overwrite unrelated files.
2. Implement **only the requested module**. Do not build ahead.
3. Reusable components, centralized design tokens, semantic accessible HTML (landmarks, labels, focus states, keyboard support, alt text), responsive from 360px up.
4. No hardcoded credentials or secrets. Backend secrets live in `backend/.env` (git-ignored). Every `VITE_*` value is public.
5. Mock data is allowed during UI work but must be clearly separated (`frontend/src/mocks/` or a file marked as illustrative) and swappable for API data behind a service function.
6. **Never invent** real inventory, prices, stock, warranties, delivery terms, contact details, addresses or business policies. Unknown values stay `null` and the UI shows a neutral "to be confirmed" state.
7. Test every module (unit tests via `node --test`, build, and a browser check for UI) and finish with a report: changed files, tests run and results, assumptions, remaining issues.
8. Keep this file and `docs/` current when architecture is approved or changes.

## Commands

```bash
# Frontend (from frontend/)
npm test            # node --test tests/
npm run build       # Vite production build (API data; add VITE_DATA_SOURCE=sample for sample records)
npm run dev         # http://127.0.0.1:5173, passes /api and /media to :8000
npm run contracts   # rewrite backend/config/contracts.json after changing shared rules in src/config
npm run release     # files for cPanel in release/ (docs/deployment.md)
npm run seed:build  # rewrite database/seeds/seed.sql from the sample catalogue

# Backend (from repo root). PHP is not on PATH on this machine; XAMPP's binary works:
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
C:/xampp/php/php.exe backend/bin/console.php help   # migrate, seed, staff:create, password:set, clean
node --test "backend/tests/*.test.mjs"              # API and database, on a throwaway MariaDB
C:/xampp/php/php.exe -l <file>                      # syntax check
```

Local database note: XAMPP provides MariaDB 10.4, not MySQL 8. Write SQL that runs on both (no MySQL-8-only features). Never connect to or change a live database, and never put real customer data in seeds.

## Current state (verified 2026-12-10)

- Frontend: React 19 + Vite 7 + React Router 7 (`HashRouter` in `main.jsx`, so URLs stay `#/...` and the static build needs no rewrites). `main.jsx` loads `GET /site` before the first render (6 s limit; no top-level `await`, it breaks the CSS order). `App.jsx` declares `<Route>`s for `/products/:productSlug`, `/compare`, `/wishlist`, `/cart`, `/checkout[/confirmation/:reference|/return]` `/info/:slug`, `/brands[/:slug]`, `/repairs/*` and `/account/*` (company, care and account pages lazy-loaded); every other path still resolves through `readRoute()` in a catch-all route. All links are built by `src/utils/routes.js` (`readRoute` + href builders, `hrefFor` for config/CMS link objects); `useStorefrontRoute` follows React Router's location and plain hash changes, and skips scroll-to-top when only the query changes.
- **Modules 01 to 17 are done.** The storefront and admin run on the PHP API (`docs/integration.md`). **Module 18 (deployment): ready, full store not yet live.** **Every push to `main` publishes to zeedat.lk** (`.github/workflows/deploy.yml`): work on branches, and merge only when the owner asks. `npm run release` (`frontend/scripts/build-release.mjs`) builds the site and `public_html/backend` for both the workflow and an upload by hand; production web rules and the CSP are in `deploy/cpanel/.htaccess` (extend the CSP when an outside service is added). Guide: `docs/deployment.md`. Check an **empty live store** too: sample data hides missing-data faults.
- **Data source:** `VITE_DATA_SOURCE` is `api` (default) or `sample`; code reads `SAMPLE_MODE` (`config/dataSource.js`). Files in `src/mocks/` are used only in sample builds and unit tests and are left out of every other bundle. "Sample" labels follow the store setting (`siteStore.isSample`, record `isSample`), not the data source.
- **Module 01 design system: done.** Tokens in `src/styles/tokens.css`, component CSS in `src/styles/design-system.css` (`zd-` prefix), components in `src/components/ui/` (import from `index.js`), toast store in `src/store/toastStore.js`. Dev-only showcase at `/design-system/` (not in the build). See `docs/design-system.md`.
- **Module 02 header & navigation: done.** `MainLayout` wraps every page; navigation components in `src/components/navigation/`, styles in `src/styles/navigation.css`, taxonomy in `src/config/navigation.js` (proposed), suggestions via `src/services/searchService.js`. Categories, brands, menu and announcement come from the API. Unknown addresses render `PlaceholderPage`. See `docs/navigation.md`.
- **Module 03 homepage: done.** `HomePage` renders the CMS-shaped `src/content/homepage.js` (sections[] with type, tone, copy, product ids and link objects) via `services/homepageService.js` and `components/home/registry.js`; styles in `src/styles/home.css` (`hp-` prefix). Site footer in `components/footer/` + `config/footer.js`; information pages at `#/info/:slug` (Module 10). Newsletter is a mock that stores nothing. See `docs/homepage.md`.
- **Module 04 product catalogue: done.** `#/shop` and `#/shop/:category[/:sub]` render `pages/CataloguePage.jsx`; filters, sort, view and page live in the URL query (`utils/catalogueQuery.js`, canonicalised and sanitised). Engine `utils/catalogueFilters.js`, async `services/catalogueService.js` (`GET /products`, abortable); `#/search?q=` uses the same page, config `config/catalogue.js`, components `components/catalogue/`, styles `styles/catalogue.css` (`ct-` prefix). Eight categories (`config/navigation.js`) are shared by the header, homepage, search, footer and shop. The development seed has 87 sample products, brands "Brand A–H" and prices labelled "Sample price". Cart persists to localStorage (no prices stored); wishlist and compare moved to versioned localStorage stores in Module 06. See `docs/catalogue.md`.
- **Module 05 product details: done.** `#/products/:productSlug[?variant=id]` renders `pages/ProductDetailsPage.jsx` (design system, `styles/product.css`, `pd-` prefix) with components in `components/product/`. `getProductDetail` returns `{ product, related, accessories }`; selection logic in `utils/variants.js`, the spec table from `config/productDetail.js` SPEC_TEMPLATES via `utils/productSpecs.js` (never name specs in components). Delivery, warranty and the WhatsApp number are null until confirmed and show "to be confirmed". Cart lines carry `variantId`; recently viewed in `store/recentlyViewedStore.js`. See `docs/product-details.md`.
- **Module 06 comparison & wishlist: done.** `#/compare` (`pages/ComparePage.jsx`) and `#/wishlist` (`pages/WishlistPage.jsx`); components in `components/compare/` and `components/wishlist/`, styles `styles/compare.css` (`cw-` prefix). `CompareTray` is global (rendered by `MainLayout`, hidden on `#/compare`, and below 1024px when the product page's sticky bar shows). Compatibility groups in `config/compare.js` (default: one group per category); rows come from `utils/compare.js` `buildComparison` (template specs only, never scores or ratings). Stores keep `{ productId, variantId, addedAt }` items under `zeedat.compare.v2` / `zeedat.wishlist.v2` and migrate v1. The cart and wishlist of a signed-in customer are saved to the account (`services/accountSync.js`); the comparison is not. See `docs/compare-wishlist.md`.
- **Module 07 cart & checkout: done.** `pages/{CartPage,CheckoutPage,OrderConfirmationPage}.jsx`, `components/cart/` (mini cart drawer rendered by `MainLayout`, opened by the header cart button and "View cart" toasts), `components/checkout/`, styles `styles/cart.css` (`ck-`). Cart store `zeedat.cart.v2` keeps ids/quantities only and `hooks/useCartQuote.js` gets prices, stock and totals from `POST /cart/quote` (`quoteCart` gives the first figure; totals stay provisional, delivery fee null). Checkout details live in `store/checkoutStore.js` (memory only). Sri Lankan address data in `config/sriLanka.js`; shared `components/forms/AddressFields.jsx`; validators in `utils/validation.js`. `placeOrder` in `services/checkoutService.js` sends ids, the expected total and an `Idempotency-Key`; ways to pay come from the store settings; hosted payment integration points in `services/paymentService.js` (`mode: 'mock'`, no card fields anywhere). After an order is stored, checkout opens it as a prefilled WhatsApp message to the store and the confirmation page repeats the button (`whatsappOrderHref`, `openWhatsApp`, hidden without a business number). See `docs/cart-checkout.md`.
- **Module 08 customer account: done.** `pages/account/`, `components/account/`, styles `styles/account.css` (`ac-`). `services/accountService.js` uses `services/accountBackend.http.js` + `services/apiClient.js` (HttpOnly cookie, CSRF header, no tokens in JS). `store/authStore.js` keeps the profile in memory. Preview login `customer@example.com` / `Preview2026` exists only in sample builds. See `docs/accounts.md`.
- **Module 09 ZEEDAT Care: done.** `#/repairs` with four service pages, booking, reference and tracking in `pages/care/`, components in `components/care/`, styles `styles/care.css` (`cr-`). The seven-stage workflow and form options live only in `config/care.js` (the account's service history uses the same stages); copy in `content/care.js`; boundary `services/careService.js`. Tracking needs the reference plus the phone or email on the request. Photos are uploaded with the request and only staff can open them. See `docs/care.md`.
- **Module 10 company & support pages: done (contact form not connected).** `pages/company/` (about, contact, stores, FAQ, support, five policy outlines, brand directory and brand pages), `components/company/`, styles `styles/company.css` (`co-`). Confirmed business details are entered in the admin (Website content); `config/company.js` is the empty built-in version. Map provider in `VITE_*`. Policies in `content/policies.js` are outlines until each section has approved `body` text and the document an `effectiveDate`. The footer (`components/footer/SiteFooter.jsx`, `config/footer.js`) is shared by every page and links every `infoPages` entry (tested). See `docs/company-support.md`.
- **Module 11 admin dashboard: done.** `#/admin` is a separate lazy route tree in `src/admin/` (`AdminLayout`, `AdminPage`, `PermissionGate`, `StatCard`, `ChartCard`, `DataTable`, `FilterBar`, `TrendChart`, `BarList`), chosen in `App.jsx` before the storefront layout; styles `styles/admin.css` (`ad-`). Sections, permissions and proposed roles in `config/admin.js`; boundary `services/adminService.js` + `adminBackend.http.js`. Staff sign in at `#/admin` (`layout/StaffSignIn.jsx`); when a session ends, a dialog asks again over the page so unsaved work is kept. See `docs/admin.md`.
- **Modules 12 and 13 admin management: done.** Product, category, brand, CSV, stock, order, customer and repair pages in `src/admin/pages/`, registered in `PAGES` (`AdminApp.jsx`). Rules in `config/{adminProducts,adminOperations}.js` (proposed, shared with PHP through the contracts file) and `utils/{adminProduct,csv}.js`.
- **Module 14 website CMS: done.** Homepage, menu, footer, contact details, search settings, media, campaigns and coupons. Every document is a list of typed fields in `config/content.js`; no field takes HTML, scripts or free link addresses. See `docs/cms.md`.
- **Module 15 database: done.** `database/migrations/` (never edit an applied file), generated `schema/schema.sql` and `seeds/seed.sql`, commands in `backend/bin/console.php`. See `docs/database.md`.
- **Module 16 REST API: done.** Everything under `/api/v1`, one route table with permissions in `backend/routes/api.php`. See `docs/api.md`.
- **Module 17 integration: done.** Also added the Staff and Settings pages (`src/admin/pages/settings/`). Not connected: card payments, contact form, newsletter, order emails.
- Legacy files kept but unused (deletion needs owner approval): `components/Icon.jsx`, `components/ProductCard.jsx`, `components/ProductDialog.jsx`, `components/ProductImageViewer.jsx`, `services/catalog.js`, `services/productDetails.js`, `styles/product-details.css`, and the legacy rules in `global.css`.
- Images: run `npm run images` after adding/changing `public/images/*.png` (WebP variants + `src/generated/image-variants.json`); render with `ResponsiveImage`. The four renders are concept images: alt text starts with "Concept image".
- Installed: Tailwind v4 (`tw:` prefix, no preflight; `tailwind.css` is imported after `global.css`), Lucide React, Zustand, React Router 7, Axios, sharp (dev).
- `main.jsx` imports global styles before `App`, so page stylesheets load after the design system. Keep that order.
- Tests: `frontend/tests/`, 191 passing (`npm test`); `backend/tests/`, 42 passing. Browser checks (headless Edge scripts, not in the repo) cover every module.
- Git: `main` is the live branch and has more than one contributor; fetch before starting. Commit and push only when the owner asks.

## Backend and integration rules

- Layers: route → controller (no rules) → validation → service (rules, transactions, audit) → model (reads). Prepared statements only.
- Read rows only through `Db::one/all/value/column`: some hosts return numbers as text, and these turn them back (tested).
- Read settings only with `Env::get()`; never `putenv()` (tested): it is shared by simultaneous requests.
- The server decides prices, discounts, totals, stock and permissions. Never use a figure or a role the client sent; the expected total is only compared.
- Every admin route names its permission (`can`). Every change checks `version`, writes inside `Db::transaction` and adds an audit entry there.
- A new endpoint needs a line in `docs/api.md` (tested) and a test in `backend/tests/`.
- Shared rules live in `frontend/src/config`; run `npm run contracts` after changing them (tested).
- Only `services/apiClient.js` sends requests. Components call services. Keep mock use behind `SAMPLE_MODE ? mock : real` in services, so sample data never reaches the API build.
- After changing anything that decides the bundle, check `dist/` for sample records (`SAMPLE-001`, `Preview2026`, `DEMO10`) and that page styles come after `.zd-button`.

## Design system rules

- Build UI from `components/ui`; new primitives go there with `zd-` CSS using tokens only, plus a showcase section and a `docs/design-system.md` entry.
- Never hardcode colours, radii or spacing in component CSS; extend `tokens.css` instead. Tests enforce the palette, the 4–8px radius limit, no raw colours in module stylesheets (`navigation.css`, `footer.css`, `home.css`, `catalogue.css`, `product.css`, `compare.css`, `cart.css`, `account.css`, `care.css`, `company.css`, `admin.css`) and AA contrast.
- Homepage copy is content (`content/homepage.js`), validated by `utils/homepageContent.js`: never put prices, stock or unconfirmed promises in it. Offers appear only when confirmed.
- Grid column gutters are fixed (`--grid-gap`); only row spacing varies (`Grid rowGap`).
- Light panels opened from dark sections (dropdowns, popups, dialogs) need `zd-tone-light`, or dark-tone styles leak in.
- Prices are LKR via `utils/formatPrice.js` (no decimals for whole amounts). Sample prices must carry the `Price` `note="Sample price"`.
- `.zd-visually-hidden` text inside a horizontal scroller needs a positioned ancestor (`position: relative` on the list), or it widens the page and phones zoom out.
- Sample promotions (`compareAt`) may exist only on products the homepage does not feature (tested).
- Scroll-triggered UI (sticky bars): use a rAF-throttled scroll listener, not IntersectionObserver alone; a fast scroll can jump an element past the viewport without an intersection change.
- `components/AppErrorBoundary.jsx` wraps the whole site and each admin page: a render error or missing page file shows a message, never a blank page. Keep both.
- Build every link with the helpers in `utils/routes.js`; never hand-write `#/...` strings.
- Saved lists (wishlist, compare, future account lists) store ids only (`{ productId, variantId, addedAt }`), never prices or stock; bump the storage key version and migrate when the shape changes.
- Comparisons show listed data only: no derived scores, ratings, rankings or "best" labels (tested).
- Totals stay provisional until ZEEDAT confirms the amount: never store prices in the cart, never send client totals as authoritative, never collect card data (payments go through a hosted provider page).
- Never store passwords, tokens or personal checkout details in localStorage; authentication is a PHP session (HttpOnly cookie). Post-sign-in redirects go through `safeNextPath()`.
- ZEEDAT Care copy never states repair prices, turnaround times, guarantees, opening hours or an address until confirmed (tested).
- Never write policy wording, company history, customer numbers or reviews without the owner's text. When browser storage changes, update the privacy page list in `content/policies.js`.
- Admin access is decided by the PHP API only. Client checks (`PermissionGate`, `can()`) tidy the interface and are never described or relied on as security. Check permissions, never role names; never link to the admin from the storefront (tested).
- Admin changes go through `ActionDialog` when they are hard to undo or visible to customers, send the record's `version`, and ask for a reason where the audit log needs one. The actor always comes from the server session. Stock changes only through adjustments, never through the product form or CSV.
- A dialog must not read the record it changes after the change succeeds (keep what it opened with): the record updates before the dialog has closed.
- Charts: carbon for the current series, `--color-stone-500` for the comparison, yellow only for fills and highlights; every chart has a table view or written values, and one axis.
- Third-party embeds (maps, social, video) load only after the visitor asks for them.
- Show times in Sri Lanka time (`Asia/Colombo`): `formatDateTime` in `components/account/AccountParts.jsx`, calendar dates in `utils/dates.js`.
- Forms: validate with `utils/validation.js` (+ `hooks/useFormValidation.js`), show an `ErrorSummary` that receives focus, inline errors with `aria-invalid`, and messages that say what to do.
- Visual checks: headless Edge enforces a ~500px minimum window, so verify phone widths with CDP device emulation or iframes, not `--window-size`. `global.css` sets smooth scrolling: use `behavior: 'instant'` in scripted scroll checks.

## Module workflow

Modules are delivered one at a time from the roadmap in `docs/architecture.md`. Each module: confirm scope → inspect → implement → test → update docs → report.
