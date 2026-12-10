# ZEEDAT database (Module 15)

MySQL 8.0.16+ or MariaDB 10.4+, InnoDB, `utf8mb4_unicode_ci`. The SQL is tested on MariaDB 10.4 (XAMPP) and uses nothing that differs on MySQL 8. Confirm the version on the hosting account before launch.

## Files

| File | Purpose |
|---|---|
| `database/migrations/0001…0008_*.sql` | The source of truth. Numbered, applied once, never edited afterwards |
| `database/schema/schema.sql` | Every migration in one file, for importing into an **empty** database. Generated |
| `database/seeds/seed.sql` | Sample data for development. Generated from the sample catalogue |
| `backend/bin/console.php` | `migrate`, `migrate:status`, `seed`, `schema:build`, `staff:create`, `password:set`, `clean` |
| `backend/tests/database.test.mjs` | Checks all of this on a throwaway database |

## Set up a development database

1. Start MySQL in XAMPP. Create a database and a user with a password (phpMyAdmin, or the `mysql` client).
2. Copy `backend/.env.example` to `backend/.env` and fill in the `DB_*` values. Keep `APP_ENV=local`.
3. Run:

```bash
php backend/bin/console.php migrate
php backend/bin/console.php seed                                  # sample data
php backend/bin/console.php password:set --email=owner@example.com   # type a password of your own
```

The seed contains no passwords, so nobody can sign in until you set one. It refuses to run when `APP_ENV` is `production` or missing, or when the database already has products or customers.

## Live database

Nothing in this project connects to a live database by itself. For the first installation, import `schema.sql` in phpMyAdmin or run `migrate` over SSH. For updates, **take a backup, then run `migrate`**. MySQL commits each `CREATE` or `ALTER` at once, so a migration that fails half-way can't be rolled back automatically.

Never import `seed.sql` into a live database.

**Adding a change:** write `0009_what_it_does.sql`, run `migrate`, then `schema:build`, and run the tests. Changing an applied file is refused (checksum).

## ER diagram

Columns are limited to keys and the ones that explain a relationship.

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : "given to"
  roles ||--o{ role_permissions : allows
  permissions ||--o{ role_permissions : "part of"
  users ||--o{ sessions : "signed in"
  users ||--o{ password_resets : requests
  users ||--o{ notification_reads : reads
  users |o--o| customers : "account of"
  customers ||--o{ customer_addresses : saves

  categories ||--o{ categories : "parent of"
  categories ||--o{ products : contains
  brands |o--o{ products : makes
  products ||--o{ product_tags : "also listed in"
  categories ||--o{ product_tags : lists
  products ||--|{ product_variants : "sold as"
  products ||--o{ product_options : offers
  product_options ||--|{ product_option_values : choices
  product_variants ||--o{ variant_option_values : combines
  product_option_values ||--o{ variant_option_values : "used by"
  products ||--o{ product_specifications : described
  products ||--o{ product_images : shows
  media ||--o{ product_images : "used as"
  users |o--o{ media : uploads

  branches ||--o{ inventory : holds
  product_variants ||--o{ inventory : "stocked as"
  product_variants ||--o{ stock_movements : "changed by"
  branches ||--o{ stock_movements : at
  orders |o--o{ stock_movements : causes

  customers ||--o| carts : owns
  carts ||--o{ cart_items : contains
  product_variants ||--o{ cart_items : "added as"
  customers ||--o| wishlists : owns
  wishlists ||--o{ wishlist_items : contains
  products ||--o{ wishlist_items : "saved as"

  customers ||--o{ orders : places
  orders ||--|{ order_items : contains
  product_variants |o--o{ order_items : "copied into"
  orders ||--|{ payments : "paid by"
  orders ||--|{ order_status_history : "moves through"
  coupons |o--o{ orders : discounts
  coupons ||--o{ coupon_redemptions : "used in"
  orders ||--o| coupon_redemptions : records
  customers ||--o{ coupon_redemptions : uses

  customers ||--o{ repair_requests : sends
  users |o--o{ repair_requests : "technician of"
  repair_requests ||--|{ repair_status_history : "moves through"
  repair_requests ||--o{ repair_notes : inspected
  repair_requests ||--o| repair_quotes : quoted
  repair_quotes ||--|{ repair_quote_items : lists
  repair_requests ||--o{ repair_attachments : "photos of"

  promotions ||--o{ banners : shows
  promotions ||--o{ promotion_products : offers
  products ||--o{ promotion_products : "offered in"
  users |o--o{ settings : edits
  users |o--o{ audit_logs : "acted in"

  users { bigint id PK
    varchar email UK
    varchar password_hash
    enum status }
  roles { smallint id PK
    varchar slug UK }
  permissions { smallint id PK
    varchar name UK }
  sessions { char id PK "SHA-256 of the cookie"
    enum area "customer or staff"
    bigint user_id FK }
  customers { bigint id PK
    bigint user_id FK,UK "null for guests"
    varchar email
    enum status }
  categories { int id PK
    int parent_id FK
    varchar path UK }
  brands { int id PK
    varchar slug UK }
  products { bigint id PK
    varchar slug UK
    int category_id FK
    int subcategory_id FK
    int brand_id FK
    enum status
    date promo_from
    date promo_to }
  product_variants { bigint id PK
    bigint product_id FK
    varchar sku UK
    decimal price
    decimal promo_price
    datetime retired_at }
  inventory { bigint variant_id PK,FK
    int branch_id PK,FK
    int quantity "never below 0" }
  stock_movements { bigint id PK
    bigint variant_id FK
    int quantity_change
    int total_before
    int total_after
    varchar reason
    bigint order_id FK }
  orders { bigint id PK
    varchar reference UK
    bigint customer_id FK
    enum status
    decimal subtotal
    decimal discount_total
    decimal delivery_fee "null: to be confirmed"
    decimal total
    char idempotency_key UK }
  order_items { bigint id PK
    bigint order_id FK
    bigint variant_id FK
    varchar product_name "copy"
    varchar sku "copy"
    decimal unit_price "copy"
    decimal line_total }
  payments { bigint id PK
    bigint order_id FK
    enum kind "charge or refund"
    enum status
    decimal amount }
  coupons { bigint id PK
    varchar code UK
    enum type
    decimal value }
  repair_requests { bigint id PK
    varchar reference UK
    bigint customer_id FK
    bigint technician_id FK
    enum status
    enum approval }
  promotions { bigint id PK
    datetime starts_at
    datetime ends_at
    enum status }
  homepage_sections { enum stage PK "draft or published"
    smallint position PK
    varchar section_key UK
    longtext content }
  settings { varchar name PK
    longtext value
    longtext draft
    int version }
  audit_logs { bigint id PK
    bigint user_id FK
    varchar action
    varchar target_type
    varchar target_id }
```

Also: `rate_limits`, `repair_devices` (choices in the booking form) and `schema_migrations` stand alone.

## Rules worth knowing

**Money** is `DECIMAL(12,2)` in LKR. No column is a float. PHP calculates in whole cents.

**Time** is UTC in `DATETIME` columns. `DATE` columns (`promo_from`, `starts_on`, …) are Sri Lanka calendar days.

**People.** `users` is who signs in. `customers` is who buys. A customer row without a `user_id` is a guest. Registering never takes over a guest's earlier orders, because an email address typed into a form proves nothing. Staff are users with a role.

**Products.** Price, SKU and stock belong to a variant; a product without options has one. The regular price stays in `price` and the promotion in `promo_price` with the product's dates, so ending a promotion never loses a price.

**Orders are history.** `order_items` copies the name, option, SKU, regular price and price paid, and `orders` copies the contact and address. Editing or archiving a product changes nothing in an old order. `delivery_fee` is `NULL`, not 0, until fees are confirmed.

**Stock** changes only inside a transaction that

1. locks the `inventory` rows (`SELECT … FOR UPDATE`) in variant and branch order, so two orders can't deadlock,
2. checks the quantity,
3. updates `inventory`, and
4. writes one `stock_movements` row per branch.

`CHECK (quantity >= 0)` is the safety net. Stock leaves when an order is placed, and goes back to the same branches if staff cancel it and choose to restock.

**Coupons.** The coupon row is locked while a limit is checked, so a "first 10 customers" code can't be used 11 times. A cancelled order releases its use.

**Double orders.** `idempotency_key` is unique: pressing the button twice returns the first order.

## Deleting and archiving

| Record | What happens |
|---|---|
| Product | Archived (`status`, `archived_at`). `RESTRICT` blocks a real delete |
| Variant | Retired when its option is removed. Its SKU becomes free, its history stays |
| Category, brand | Deleted only when no product uses it. Otherwise hide it |
| Customer, staff | Suspended. `RESTRICT` while orders, repairs or audit entries exist |
| Order, payment, movement, audit entry | Never deleted |
| Image | Deleted only when nothing uses it |
| Address, cart, wishlist, session | Deleted for good (`CASCADE` from the customer or user) |
| Campaign, unused coupon | Deleted. A coupon used on an order can only be paused |

The law on keeping and erasing personal data is for the owner to confirm. A process for erasure requests is not built.

## Database accounts

Give the website's account `SELECT, INSERT, UPDATE, DELETE` on its own database and use a second account for migrations if the host allows it. For an append-only audit log, revoke `UPDATE` and `DELETE` on `audit_logs`, `stock_movements` and `order_status_history`; the API never uses them there.

## Assumptions to confirm

- One "Main store" branch is created. Rename it or add branches once they are confirmed.
- Roles are the proposed ones from Module 11, plus the Content editor from Module 14.
- The low-stock level starts at 5 per variant and can be changed per variant.
- Online orders are off and no payment method is enabled until the owner turns them on in Settings.
