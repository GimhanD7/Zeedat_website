# ZEEDAT architecture

Project rules live in `/CLAUDE.md`. This document records the current implementation, the design decisions behind it and the module roadmap. Sections marked **Proposed** await the owner's approval.

## Current implementation (verified 2026-12-10)

### Frontend (`frontend/`)

- React 19 + Vite 7, JSX. `main.jsx` loads fonts, `global.css` and `tailwind.css` **before** importing `App.jsx`, so page stylesheets come later in the bundle and can refine design-system rules. It must not use a top-level `await`, which changes that order in the build (tested).
- `main.jsx` loads `GET /site` (content, menus, brands, checkout choices) before the first render, for at most 6 seconds.
- `App.jsx` maps routes to pages with React Router 7 and `HashRouter`. `/admin` is a separate, lazy route tree. A catch-all route uses `hooks/useStorefrontRoute.js` and `utils/routes.js` for the homepage, shop and search.
- **Data:** components → `services/` → `services/apiClient.js` (Axios) → `/api/v1`. `config/dataSource.js` switches a build to sample records. See [integration.md](integration.md).
- Layout: `layouts/MainLayout.jsx`. Navigation (Module 02): `components/navigation/` (`Header`, `MegaMenu`, `SearchBar`, `MobileMenu`, `AccountMenu`, `MobileBottomNav`, …), `config/navigation.js`, `services/searchService.js`, stores for recent searches, cart/wishlist counts and drawer state. See `docs/navigation.md`.
- Homepage (Module 03): `pages/HomePage.jsx` renders `content/homepage.js` through `services/homepageService.js` and `components/home/registry.js`; styles in `styles/home.css`. Footer: `components/footer/SiteFooter.jsx`, `config/footer.js`, `styles/footer.css`. See `docs/homepage.md`.
- Catalogue (Module 04): `pages/CataloguePage.jsx`, `components/catalogue/`, `config/catalogue.js`, `services/catalogueService.js`, `utils/{catalogueQuery,catalogueFilters,pagination,persist}.js`, `hooks/useCatalogue.js`, `store/compareStore.js`, `styles/catalogue.css`. Filters live in the URL query. See `docs/catalogue.md`.
- Product details (Module 05): `pages/ProductDetailsPage.jsx`, `components/product/`, `config/productDetail.js`, `config/contact.js`, `mocks/productDetails.js`, `utils/{variants,productSpecs,whatsapp}.js`, `hooks/useProductDetail.js`, `store/recentlyViewedStore.js`, `styles/product.css`. See `docs/product-details.md`.
- Comparison and wishlist (Module 06): `pages/{ComparePage,WishlistPage}.jsx`, `components/compare/`, `components/wishlist/`, `components/catalogue/CompareTray.jsx` (rendered by `MainLayout`), `config/compare.js`, `utils/{compare,savedList}.js`, `store/{compareStore,wishlistStore}.js` (versioned, localStorage), `styles/compare.css`. See `docs/compare-wishlist.md`.
- Cart and checkout (Module 07): `pages/{CartPage,CheckoutPage,OrderConfirmationPage}.jsx`, `components/cart/`, `components/checkout/`, `components/forms/AddressFields.jsx`, `store/{cartStore,checkoutStore}.js`, `services/{cartService,discountService,checkoutService,paymentService}.js`, `mocks/checkoutConfig.js`, `config/sriLanka.js`, `utils/validation.js`, `styles/cart.css`. See `docs/cart-checkout.md`.
- Customer accounts (Module 08): `pages/account/` (lazy-loaded), `components/account/`, `config/account.js`, `store/authStore.js`, `services/{accountService,accountBackend.http,apiClient}.js`, `mocks/{accountData,mockAccountBackend}.js`, `hooks/{useFormValidation,useAsyncData}.js`, `utils/timeline.js`, `styles/account.css`. See `docs/accounts.md`.
- ZEEDAT Care (Module 09): `pages/care/` (lazy-loaded), `components/care/`, `config/care.js`, `content/care.js`, `mocks/careData.js`, `services/careService.js`, `utils/{repairView,dates,attachments}.js`, `styles/care.css`. See `docs/care.md`.
- Company and support (Module 10): `pages/company/` (lazy-loaded), `components/company/`, `config/company.js`, `content/{company,faq,policies}.js`, `services/{companyService,contactService,brandService}.js`, `utils/{maps,faqSearch}.js`, `styles/company.css`. See `docs/company-support.md`.
- Admin (Modules 11 to 14 and 17): `admin/` (lazy-loaded, own layout), `config/{admin,adminProducts,adminOperations}.js`, `store/adminStore.js`, `services/{adminService,adminBackend.http}.js`, `utils/{dateRange,adminMetrics,chartScale,tableSort,adminProduct,csv,pageOf}.js`, `styles/admin.css`. See `docs/admin.md`.
- Legacy files now unused, kept until the owner approves deletion: `components/{Icon,ProductCard,ProductDialog,ProductImageViewer}.jsx`, `services/catalog.js`, `services/productDetails.js`, `styles/product-details.css`, and the old header, hero, collection, campaign and footer rules in `global.css`.
- Sample records: `mocks/`, only in builds with `VITE_DATA_SOURCE=sample` and in unit tests.
- Styles: `styles/tokens.css` (all design tokens), `design-system.css` (`zd-` components), `tailwind.css` (`tw:` utilities, no preflight), `global.css`.
- Design system: `components/ui/`, `store/toastStore.js`, `utils/{cx,formatPrice,gridSpan}.js`, showcase in `design-system/` + `src/design-system/` (dev only), samples in `mocks/designSystemSamples.js`.
- Styles also include `navigation.css` (header, menus, bottom nav, placeholder pages), `footer.css`, `home.css`, `catalogue.css`, `product.css` and `compare.css`.
- Images: `npm run images` (sharp, dev dependency) writes WebP variants to `public/images/optimized/` and `src/generated/image-variants.json`; `components/ui/ResponsiveImage` serves them.
- Tests: `frontend/tests/` with `node --test`.

### Backend (`backend/`)

PHP 8.1 or later, PDO, no Composer packages. `public/index.php` → `routes/api.php` (method, path, handler, permission) → middleware → controller → validation → service (rules, transactions, audit) → model. Rules shared with the interface are exported from the frontend config to `backend/config/contracts.json` (`npm run contracts`). Endpoints, security and tests: [api.md](api.md).

### Database (`database/`)

Numbered `.sql` migrations run by `backend/bin/console.php`, a generated `schema.sql` and sample seeds. MySQL 8.0.16+ or MariaDB 10.4+. Tables, ER diagram and rules: [database.md](database.md).

## Design decisions

- **Layers:** components never talk to the API or a mock directly; services do. Controllers hold no rules; services do.
- **Trust:** prices, discounts, totals, stock and permissions are decided by the server.
- **Sessions:** server-side, HttpOnly cookies, separate for customers and staff, CSRF token on each change.
- **Routing:** moving from `#/` to path URLs needs `BrowserRouter`, `.htaccess` rewrites, new href builders in `utils/routes.js` and redirects from the old links. Search engines need this (Module 18).

### Deployment (cPanel/Apache)

Every push to `main` publishes to zeedat.lk through GitHub Actions. The website goes to `public_html/`, the API to `public_html/backend/` behind two `.htaccess` locks, uploaded images to `public_html/media/` and private files to a folder outside it. HTTPS is required. Details: [deployment.md](deployment.md).

## Module roadmap

| # | Module | Scope |
|---|--------|-------|
| 0 | Foundation | **Done** as part of the modules below. Motion was not needed |
| 1 | Design system | **Done (2026-12-05).** Tokens, 12-column grid, UI components, dev-only showcase. See `docs/design-system.md` |
| 2 | Header & navigation | **Done (2026-12-05).** Announcement, sticky header, mega menu, smart search, account, wishlist/cart counts, mobile menu, search drawer, bottom nav. See `docs/navigation.md` |
| 3 | Home page | **Done (2026-12-05).** 13 CMS-driven sections + site footer and information-page routes. See `docs/homepage.md` |
| 4 | Product catalogue | **Done (2026-12-06).** Shop and eight category pages, URL-synced filters, sort, grid/list, pagination, quick view, wishlist, compare, quick add, search results (Module 17). See `docs/catalogue.md` |
| 5 | Product details | **Done (2026-12-07).** React Router product route, gallery with zoom, variant-specific price/stock/SKU, quantity, cart, buy now, wishlist, WhatsApp inquiry (number to be confirmed), config-driven specifications, warranty/delivery to be confirmed, related, accessories, recently viewed, sticky mobile bar. See `docs/product-details.md` |
| 6 | Product comparison and wishlist | **Done (2026-12-07).** Requested as Module 06 by the owner. Up to four compatible products side by side, floating tray, differences highlight and filter, replace/remove, responsive table, wishlist page with option choice, move to cart, Undo, versioned local storage. See `docs/compare-wishlist.md` |
| 7 | Shopping cart and checkout UI | **Done (2026-12-09).** Cart page, mini cart drawer, quantity/option editing with Undo, sample discount code, delivery/pickup with estimate placeholder, provisional LKR summary; guest checkout in four steps with Sri Lankan address fields, payment method selection (no card fields), review and confirmation; hosted payment gateway integration points (mock). See `docs/cart-checkout.md` |
| 8 | Customer account UI | **Done (2026-12-09).** Sign-in, registration, forgot/reset password, dashboard (overview, orders with tracking timeline, repairs, wishlist, addresses, profile, security) with mock authentication behind a prepared PHP session adapter. See `docs/accounts.md` |
| 9 | ZEEDAT Care UI | **Done (2026-12-10).** Four service pages, booking form with device/model, description, appointment request and optional images, reference number, seven-stage tracking, service history, questions, WhatsApp placeholder (mock). See `docs/care.md` |
| 10 | Company and support pages | **Done (2026-12-10).** About, contact, stores, brand directory, FAQ, delivery, warranty, returns, privacy, terms, support; contact form (not connected), configurable contact details, social links, WhatsApp and maps; shared footer. See `docs/company-support.md` |
| 11 | Admin dashboard | **Done (2026-12-10).** Requested as Module 11 by the owner. Separate `/admin` layout, collapsible sidebar, search, notifications, profile, revenue, order, product, stock and repair statistics, charts, date ranges, permission-ready routes (mock; no staff sign-in). See `docs/admin.md` |
| 12 | Admin product management | **Done (2026-12-10, mock).** Products, categories, brands, images, variants and SKUs, category specification forms, pricing, warranty, stock adjustments, branch stock, CSV. See `docs/admin.md` |
| 13 | Admin operations management | **Done (2026-12-10, mock).** Orders, payments, refund requests, printable summary, customers, repairs, quotations, audit log view. Authorization and audit integration points in `docs/admin.md` |
| 14 | Website CMS | **Done (2026-12-10).** Homepage sections, banners, menu, footer, contact details, search settings, media library, drafts, preview, scheduled campaigns, coupons. See `docs/cms.md` |
| 15 | Database | **Done (2026-12-10).** Migrations, schema, sample seeds, console commands, tests on a throwaway database. See `docs/database.md` |
| 16 | REST API | **Done (2026-12-10).** Layered PHP API under `/api/v1` with sessions, CSRF, permissions, rate limits, transactions, audit log and tests. See `docs/api.md` |
| 17 | Integration | **Done (2026-12-10).** Axios client, storefront, accounts, cart and wishlist sync, orders, repairs and admin on the API, staff sign-in, Staff and Settings pages. See `docs/integration.md` |
| 18 | Production deployment | **Package ready (2026-12-10):** `npm run release` and automatic publishing from `main`, guide in [deployment.md](deployment.md). Tried on a local Apache; the full store is not live yet. SEO addresses and analytics are open |

## Open decisions (need owner input)

- Payment provider, delivery areas/fees, returns and warranty policies (none may be invented).
- Real product catalogue, brand list, photography, pricing and stock source.
- WhatsApp business number, product warranty and delivery wording, accessory pairings (`docs/product-details.md`).
- Admin roles and what each may see, the definition of revenue, the low-stock level, and the cancellation, refund and suspension rules (`docs/admin.md`).
- Whether a coupon may be used on products with a promotional price (`docs/cms.md`).
- How to handle a request to delete personal data.
- Approval to delete the unused legacy product files (listed above).
- Confirm the eight-category taxonomy, sub-categories and spec filters (`docs/catalogue.md`).
- Production host versions (PHP, MySQL vs MariaDB) and API domain layout.
- Repair service scope (devices covered, booking, pricing, turnaround), delivery and returns/warranty wording, contact details and social accounts for the footer and information pages.
- Newsletter: list provider and consent wording before sign-up is connected.
- Real product photography (the four renders are concept images).
