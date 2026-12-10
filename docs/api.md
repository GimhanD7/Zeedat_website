# ZEEDAT API (Module 16)

PHP 8.1 or later, PDO, no Composer packages. Every endpoint is under `/api/v1`. The route table is [backend/routes/api.php](../backend/routes/api.php); a test fails when a route is missing here.

## Run and test it

```bash
# Development server (needs backend/.env and a migrated database, see docs/database.md)
php -S 127.0.0.1:8000 -t backend/public backend/public/index.php

# Database and API tests on a throwaway MariaDB. Never touches an installed database.
node --test "backend/tests/*.test.mjs"
```

The tests find XAMPP's PHP and MariaDB. Elsewhere, set `PHP_BIN` (file) and `MYSQL_BIN` (folder).

## Layers

| Folder | Job |
|---|---|
| `config/` | Start-up, database connection, `contracts.json` (rules shared with the interface, from `npm run contracts`) |
| `routes/` | One table: method, path, handler, what it needs |
| `middleware/` | Sessions, who is asking, CSRF, rate limits |
| `controllers/` | Read the request, call a service, choose the status |
| `validation/` | Clean and check input |
| `services/` | Business rules and transactions |
| `models/` | Read queries and the shape of records |
| `utils/` | Request, response, router, PDO helper, money, dates |

## Requests and answers

- Send JSON (`Content-Type: application/json`). Forms with files are `multipart/form-data`; structured fields travel as JSON in one part named `data`.
- Success: `{ "data": … }`. Error: `{ "error": { "code", "message", "fields" } }`. `fields` holds messages by form field id.
- Money is in rupees, with at most two decimals. Times are ISO 8601 with `+05:30`. Ids are text.
- Lists answer `{ items, total, page, pages, pageSize }` and take `page`, `sort=key:asc|desc` and `q`.

| Status | Meaning |
|---|---|
| 200, 201 | Done, created |
| 400 | Not readable, wrong current password, or a used link |
| 401 | Not signed in (or a wrong email and password) |
| 403 | Signed in without the permission |
| 404 | Not found, or it belongs to someone else |
| 405, 413, 415 | Method, size or type not accepted |
| 409 | Not possible now: the record changed (`code: conflict`), the cart changed, or the step is not allowed |
| 419 | CSRF token missing or old: get a new one and repeat |
| 422 | Check `fields` |
| 429 | Too many attempts. `Retry-After` says how long to wait |
| 500 | Our mistake. The message has a reference that is also in the server log |

## Security

- **Sessions.** The cookie holds a random token; the database holds only its SHA-256. `HttpOnly`, `Secure` in production, `SameSite=Lax` for customers and `Strict` for staff. Customers and staff have separate cookies. A new session starts at every sign-in and password change. Staff sessions end after 30 idle minutes or 12 hours.
- **CSRF.** Every change needs `X-CSRF-Token` from `GET /auth/csrf` (staff: `GET /admin/auth/csrf`). Signing in answers with a new token in the same header. Two requests that change nothing are exempt: cart prices and repair tracking.
- **Passwords.** `password_hash`, 10 to 72 characters by the shared rules. A wrong email and a wrong password give the same answer in the same time. Reset links work once, for 30 minutes.
- **Authorization.** Permissions are read from the database on each request. Suspending someone works at once. Customer queries always carry the customer id of the session, so another person's record is "not found".
- **Rate limits** are stored in the database and count by IP address (`REMOTE_ADDR`), plus by account for sign-in. Behind a proxy or CDN, configure Apache (`mod_remoteip`) so that address is the visitor's.
- **Prices, discounts, totals and stock** come from the database while placing an order. The total the shopper saw is only compared: when it differs, the order is refused.
- **Orders** are stored in one transaction that locks the stock rows. `Idempotency-Key` makes a repeated request return the first order.
- **Uploads.** The content decides the type (JPG, PNG, WebP), with limits on size and dimensions. Files get random names. Repair photos are private.
- **Audit log.** Each staff change writes who, what and why in the same transaction.
- **Errors** never contain SQL, paths or settings.
- **Cards.** There is no field for card data, and a payment reference that looks like a card number is refused.

## Public

| Endpoint | Purpose |
|---|---|
| `GET /health` | API and database answer |
| `GET /site` | What the website needs to start: published content, running campaigns, categories, brands, checkout choices, `isSample` |
| `GET /products` | Product list with filters. `category`, `sub`, `q`, `brand`, `availability`, specification keys, `min`, `max`, `sort`, `view`, `page` |
| `GET /products/lookup` | `ids=1,5,17` (up to 100). Unknown and hidden products are left out |
| `GET /products/comparable` | `group=`: products that can be compared |
| `GET /products/{slug}` | `{ product, related, accessories }` |
| `GET /search` | `q=`: suggestions `{ products, categories, brands }` |
| `GET /categories` | Visible categories with their menu groups |
| `GET /brands` | Visible brands with product counts |
| `GET /brands/{slug}` | One brand with its categories and products |
| `POST /cart/quote` | `{ items: [{ productId, variantId, quantity }], coupon }` → prices, problems, provisional totals |
| `GET /checkout/config` | Delivery and payment choices, `acceptingOrders` |
| `POST /checkout/orders` | `{ items, customer, fulfilment: { method, address }, paymentMethod, discountCode, expectedTotal }` with the header `Idempotency-Key` |
| `GET /care/devices` | Devices for the repair form |
| `POST /care/requests` | Repair form, with up to the allowed number of images in `attachments[]` |
| `POST /care/track` | `{ reference, contact }`. One message for every mismatch |

A product's stock is shown as a number up to 10, so the exact level stays private.

## Customers

| Endpoint | Purpose |
|---|---|
| `GET /auth/csrf` | `{ csrfToken }` |
| `GET /auth/session` | `{ user }`, or `null` for a guest |
| `POST /auth/sign-in` | `{ email, password, remember }` |
| `POST /auth/sign-out` | Ends this session |
| `POST /auth/register` | `{ firstName, lastName, email, phone, password, marketingEmails }` |
| `POST /auth/password/forgot` | `{ email }`. Always answers the same |
| `POST /auth/password/check` | `{ token }` → `{ valid }` |
| `POST /auth/password/reset` | `{ token, password }`. Ends every session of the account |
| `PATCH /account/profile` | Changing the email needs `currentPassword` |
| `PUT /account/password` | `{ currentPassword, newPassword }`. Ends the other sessions |
| `GET /account/addresses` | Saved addresses |
| `POST /account/addresses` | Add one |
| `PUT /account/addresses/{id}` | Change one |
| `DELETE /account/addresses/{id}` | Delete one |
| `POST /account/addresses/{id}/default` | Make it the default |
| `GET /account/orders` | Own orders |
| `GET /account/orders/{reference}` | One order |
| `GET /account/repairs` | Own repair requests, with a sent quotation |
| `GET /account/sessions` | Signed-in devices |
| `DELETE /account/sessions/others` | Sign out elsewhere |
| `GET /account/cart` | Saved cart: ids and quantities, no prices |
| `PUT /account/cart` | Replace it |
| `POST /account/cart/merge` | Join it with this device's cart after signing in |
| `GET /account/wishlist` | Saved wishlist |
| `PUT /account/wishlist` | Replace it |
| `POST /account/wishlist/merge` | Join it with this device's list |

Guest orders are never added to an account by email alone, because nobody has proved that the address is theirs.

## Staff

"Permission" is what the server checks. Changes to an existing record send its `version`; an old one answers 409.

| Endpoint | Permission | Purpose |
|---|---|---|
| `GET /admin/auth/csrf` | none | `{ csrfToken }` for staff |
| `POST /admin/auth/sign-in` | none | `{ email, password }` |
| `POST /admin/auth/sign-out` | signed in | Ends this session |
| `PUT /admin/auth/password` | signed in | Change the own password |
| `GET /admin/session` | signed in | Name, role, permissions |
| `GET /admin/dashboard` | `dashboard.view` | `from`, `to`. Blocks the role may not see are `null` |
| `GET /admin/search` | signed in | `q=`. Groups by permission |
| `GET /admin/notifications` | signed in | By permission |
| `POST /admin/notifications/read` | signed in | `{ ids }` |
| `GET /admin/catalogue-options` | `products.view`, `content.view` or `promotions.view` | Categories and brands with counts |
| `GET /admin/products` | same | Product list |
| `POST /admin/products` | `products.manage` | Add. `publish: true` checks everything the store needs |
| `GET /admin/products/lookup` | `products.view`, `content.view` or `promotions.view` | `ids=`: short records |
| `GET /admin/products/export` | `products.view` | Rows for a CSV file |
| `POST /admin/products/import/check` | `products.manage` | `{ csv }` → what each row would do |
| `POST /admin/products/import` | `products.manage` | `{ csv }`. Applies the correct rows: all or none |
| `GET /admin/products/{id}` | `products.view` or `inventory.view` | Short record |
| `GET /admin/products/{id}/edit` | `products.view` | Everything in the form |
| `PUT /admin/products/{id}` | `products.manage` | Save. Never changes stock |
| `POST /admin/products/{id}/status` | `products.manage` | `draft`, `published`, `archived` |
| `POST /admin/products/{id}/duplicate` | `products.manage` | A draft copy without SKUs and stock |
| `POST /admin/categories` | `products.manage` | Add |
| `PUT /admin/categories/{slug}` | `products.manage` | Change |
| `DELETE /admin/categories/{slug}` | `products.manage` | Only when empty |
| `POST /admin/categories/{slug}/move` | `products.manage` | `{ step: -1 or 1 }` |
| `POST /admin/brands` | `products.manage` | Add |
| `PUT /admin/brands/{slug}` | `products.manage` | Change |
| `DELETE /admin/brands/{slug}` | `products.manage` | Only when unused |
| `GET /admin/stock` | `inventory.view` | Stock by SKU |
| `GET /admin/stock/movements` | `inventory.view` | History |
| `POST /admin/stock/{id}/adjustments` | `inventory.adjust` | `{ mode: add, remove, set or transfer, quantity, reason, note, branchId, toBranchId }` |
| `PUT /admin/settings/branch-inventory` | `inventory.adjust` | `{ on }` |
| `GET /admin/orders` | `orders.view` | `status`, `payment`, `fulfilment`, `days` |
| `GET /admin/orders/{reference}` | `orders.view` | One order |
| `POST /admin/orders/{reference}/{action}` | `orders.manage`, refunds `orders.refund` | `advance`, `payment`, `cancel`, `refund`, `withdraw-refund` |
| `GET /admin/customers` | `customers.view` | Name, email or phone |
| `GET /admin/customers/{id}` | `customers.view` | With orders and repairs the role may see |
| `POST /admin/customers/{id}/status` | `customers.manage` | `{ status, reason }`. Suspending ends the sessions |
| `GET /admin/repairs` | `repairs.view` | `status`, `technician`, `days` |
| `GET /admin/repairs/{reference}` | `repairs.view` | One request |
| `GET /admin/repairs/{reference}/attachments/{id}` | `repairs.view` | A photo |
| `POST /admin/repairs/{reference}/{action}` | `repairs.manage` | `assign`, `note`, `quote`, `reply`, `advance`, `cancel` |
| `GET /admin/content` | `content.view` | Website documents |
| `GET /admin/content/{key}` | `content.view` | Draft and published version |
| `PUT /admin/content/{key}` | `content.manage` | Save a draft |
| `POST /admin/content/{key}/publish` | `content.publish` | Put the draft on the website |
| `POST /admin/content/{key}/discard` | `content.manage` | Back to the published version |
| `GET /admin/media` | `content.view`, `products.view` or `promotions.view` | Image library |
| `POST /admin/media` | `content.manage` or `products.manage` | `file` and `alt` |
| `PATCH /admin/media/{id}` | `content.manage` | `{ alt }` |
| `DELETE /admin/media/{id}` | `content.manage` | Only when unused |
| `GET /admin/campaigns` | `promotions.view` | Campaigns |
| `POST /admin/campaigns` | `promotions.manage` | Add a draft |
| `GET /admin/campaigns/{id}` | `promotions.view` | One campaign |
| `PUT /admin/campaigns/{id}` | `promotions.manage` | Change |
| `DELETE /admin/campaigns/{id}` | `promotions.manage` | Drafts only |
| `POST /admin/campaigns/{id}/status` | `promotions.manage` | `published` or `draft` |
| `GET /admin/coupons` | `promotions.view` | Codes with their use |
| `POST /admin/coupons` | `promotions.manage` | Add |
| `PUT /admin/coupons/{id}` | `promotions.manage` | Change. A used code keeps its text |
| `DELETE /admin/coupons/{id}` | `promotions.manage` | Only when never used |
| `POST /admin/coupons/{id}/status` | `promotions.manage` | `active` or `paused` |
| `GET /admin/audit` | `audit.view` | `type=`, `id=`: the history of one record |
| `GET /admin/staff` | `staff.manage` | Staff accounts and roles |
| `POST /admin/staff` | `staff.manage` | Add. The person sets a password with an emailed link |
| `PUT /admin/staff/{id}` | `staff.manage` | Change. Nobody changes their own role |
| `POST /admin/staff/{id}/status` | `staff.manage` | `active` or `suspended`. One owner always remains |
| `GET /admin/settings/store` | `settings.manage` | Accepting orders, ways to pay, sample label |
| `PUT /admin/settings/store` | `settings.manage` | Change them |

## Hosting

Keep `backend/` outside `public_html` and expose only a one-line `public_html/api/index.php` that requires `backend/public/index.php`. The layout, and how the site calls the API, are in [integration.md](integration.md). Run `php backend/bin/console.php clean` once a day.

## Adding an endpoint

1. Add the route with `can` (admin) or `auth`.
2. Put the rules in a service, inside `Db::transaction` when it writes more than one row, and write the audit entry there.
3. Add it here and to `backend/tests/api.test.mjs`.

## Not included yet

Card payments (they need a hosted payment provider), order emails, delivery fees (not confirmed), the contact form and the newsletter. Uploaded images keep their camera data (EXIF), because the PHP on the development machine has no image library.
