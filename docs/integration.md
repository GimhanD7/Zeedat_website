# Frontend and API (Module 17)

The storefront and the admin read and write through the PHP API. Nothing in a normal build contains sample records.

## Two data sources

`VITE_DATA_SOURCE` in `frontend/.env` decides at build time:

| Value | What it does |
|---|---|
| `api` (default) | Everything comes from `/api/v1`. The mock files are left out of the bundle |
| `sample` | Made-up records in the browser, for interface work without PHP or MySQL. Never publish this build as the shop |

Code reads it as `SAMPLE_MODE` (`config/dataSource.js`). Write `SAMPLE_MODE ? mock : real` in a service, never in a component that could ask the service instead, and the build drops the unused side. Unit tests use sample data unless the file sets `process.env.VITE_DATA_SOURCE = 'api'` before importing.

Labels such as "Sample price" do **not** depend on this. They follow the store setting "The products, prices and orders are samples" (Admin → Settings), because a development database holds samples too.

## Run it

```bash
# 1. API: needs backend/.env and a migrated database, see database.md
C:/xampp/php/php.exe -S 127.0.0.1:8000 -t backend/public backend/public/index.php
# 2. Site: http://127.0.0.1:5173, passes /api and /media on to port 8000
cd frontend && npm run dev
# Interface work without an API (PowerShell)
$env:VITE_DATA_SOURCE='sample'; npm run dev
```

## The client

`services/apiClient.js` (Axios) is the only file that sends requests. `apiRequest(path, { method, body, signal, headers })` resolves the `data` part of the answer and throws `ApiError` (`status`, `code`, `message`, `fields`).

- **Address:** `VITE_API_BASE_URL`, a path on the site's own origin. Session cookies do not travel to another domain.
- **Session:** an HttpOnly cookie set by PHP. JavaScript never sees a token and stores none.
- **CSRF:** fetched before the first change, kept in memory, one for customers and one for staff. After a `419` the client gets a new token and repeats the request once.
- **Ended session:** a `401` tells the store of that area. Customers go to sign-in, staff get a dialog over the page.
- **Files** are sent as `FormData` with a longer time limit.

## Where each feature connects

| Feature | Service | Endpoints |
|---|---|---|
| Start-up: content, menus, brands, checkout choices | `siteService` → `siteStore` | `GET /site` |
| Shop, filters, search results | `catalogueService` | `GET /products` |
| Search suggestions | `searchService` | `GET /search` |
| Product page, saved lists, recently viewed | `productService` → `productStore` | `GET /products/{slug}`, `/products/lookup` |
| Brand pages | `brandService` | `GET /brands/{slug}` |
| Cart prices, stock, discount codes | `cartService`, `discountService`, `useCartQuote` | `POST /cart/quote` |
| Orders | `checkoutService` | `POST /checkout/orders` |
| Account | `accountService`, `accountBackend.http`, `authStore` | `/auth/*`, `/account/*` |
| Cart and wishlist on every device | `accountSync` | `/account/cart`, `/account/wishlist` |
| Repairs | `careService` | `/care/*` |
| Admin | `adminService`, `adminBackend.http`, `adminStore` | `/admin/*` |

The full contract is in [api.md](api.md).

## What the server decides

- The cart sends ids and quantities. The server answers with prices, stock, discounts and totals, and the page shows those. Until the answer arrives the figures are dimmed, and "Place order" waits for it.
- An order carries the total the shopper saw. If the server's total differs, it refuses the order and the shopper sees the new amounts first.
- One `Idempotency-Key` is used for an order until it succeeds, so a repeated click or a lost answer can't create two orders.
- Hiding a button in the admin is tidiness. The API checks every permission itself.

## Cart and wishlist in the account

- On sign-in, what the guest collected is added to the account's lists, and the account's lists are then shown on the device.
- Later changes are saved shortly after they are made. One that could not be saved is remembered (`zeedat.account-sync.v1`: the account id and two yes/no marks) and sent the next time.
- On sign-out, pending changes are sent first and the lists leave the device. If the server can't be reached, the person stays signed in and is told so.
- The comparison stays in the browser.

## When something goes wrong

- **The API is down at start-up:** the site shows its built-in content and menus, retries with growing pauses, and each list shows an error with "Try again". After 6 seconds it no longer waits before showing the page.
- **A request fails later:** earlier results stay visible with a message.
- **A form is refused:** messages appear at the fields the server names.
- **A tab left open for 10 minutes** refreshes content and settings when someone comes back to it.

## Hosting

The site and the API must share one origin. `npm run release` makes the files for cPanel; the steps are in [deployment.md](deployment.md).

## Not connected

Card payments (no provider chosen), the contact form, the newsletter and order emails. Each says so where a visitor would meet it.

## Tests

- `frontend/tests/api-client.test.js`, `api-mode.test.js`, `api-admin.test.js`: the client, the storefront services and the admin against a stand-in server.
- `backend/tests/*.test.mjs`: the real API on a throwaway database.
