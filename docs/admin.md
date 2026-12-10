# ZEEDAT Admin (Modules 11 to 14 and 17)

Staff dashboard (Module 11), product and stock management (Module 12), order, customer and repair management (Module 13), website content (Module 14, see [cms.md](cms.md)), and staff accounts and store settings (Module 17) at `#/admin`, with their own layout and lazy-loaded bundles. The admin works on the PHP API with a staff session. A sample build (`VITE_DATA_SOURCE=sample`) uses made-up records in the browser instead; its changes last until the page reloads and it has no sign-in.

## Signing in

- The first owner is created on the server: `php backend/bin/console.php staff:create` (it asks for the details; see [database.md](database.md)). Owners add other people under **Staff and roles**; each new person gets an email with a link to choose a password.
- A staff session ends after 30 idle minutes or 12 hours. "Sign in again" then opens over the page, so unsaved work is kept. Someone else signing in starts with a clean page.
- Staff and customers have separate sessions, even in one browser.

## Security: read this first

Nothing in the browser protects the admin. The bundle is public JavaScript, and `PermissionGate` and the filtered sidebar only decide what is *shown*. The PHP API protects the records (`backend/routes/api.php` names the permission of each request). It:

1. requires a staff session (HttpOnly, Secure, SameSite=Strict cookie) on every `/admin` request and answers `401` without one;
2. loads the person's role and permissions from the database on each request, never from anything the client sends, and answers `403` when the permission is missing;
3. leaves out of the answer whatever the role may not see (for example `sales: null` without `revenue.view`);
4. checks the CSRF token on every change, limits sign-in attempts, and writes an audit log.

The storefront never links to the admin (tested), which is tidiness and not protection.

## Files

| Path (under `frontend/src/`) | Purpose |
|---|---|
| `admin/AdminApp.jsx` | `/admin` route tree, generated from `config/admin.js` |
| `admin/layout/` | `AdminLayout` (shell), `AdminSidebar` + `AdminMenuDrawer`, `AdminHeader` (notifications, profile, sign-out), `PasswordDialog`, `StaffSignIn` (page, and the dialog when a session ends), `AdminSearch` |
| `admin/components/` | `AdminPage`, `PermissionGate`, `StatCard`, `ChartCard`, `Panel`, `DataTable`, `FilterBar` + `DateRangeFilter`, `ListControls` (search, filter, list states), `SubNav`, `ActionDialog`, `AuditTrail`, `Timeline`, `RecordState`, `RecordDrawer`, `Bits` (`Status`, `Figures`, `Facts`) |
| `admin/hooks/` | `useAdminData` (load, abort, reload), `useListQuery` (filters in the URL), `useRecord` (one record and its actions), `useUnsavedGuard` |
| `admin/charts/` | `TrendChart` (line or columns), `BarList` |
| `admin/pages/` | `DashboardPage`, `InventoryPage`, `products/`, `orders/`, `customers/`, `repairs/`, `content/`, `promotions/`, `settings/` (`StaffPage`, `SettingsPage`), `AdminNotFoundPage` |
| `config/admin.js` | Sections, permissions, **proposed** roles |
| `config/adminProducts.js` | Required specifications per category, SKU format, warranty, image, stock and import settings (**proposed**) |
| `config/adminOperations.js` | Order, payment, refund and repair workflow rules (**proposed**) |
| `services/adminService.js` | The only data boundary: the API, or the mock in a sample build (`config/dataSource.js`) |
| `services/adminBackend.http.js` | PHP adapter: one function per endpoint |
| `mocks/{adminData,adminDb}.js` | Generated sample records, and the in-memory store that holds changes |
| `mocks/{mockAdminBackend,mockAdminCatalogue,mockAdminOperations,mockAdminContent,mockAdminStaff}.js` | The mock backend. A test checks that it and the adapter offer the same functions |
| `store/adminStore.js` | Session, notifications, open record (memory); sidebar preference (`zeedat.admin.ui.v1`) |
| `utils/{dateRange,adminMetrics,chartScale,tableSort,adminProduct,csv,pageOf}.js` | Pure logic, unit tested |
| `styles/admin.css` | `ad-` prefix, tokens only |

## Adding a section page

1. Give the section an id, path, icon and permission in `config/admin.js`. A new permission also needs a label in `PERMISSION_LABELS`, a migration, and the routes that check it.
2. Build the page with `AdminPage`, `FilterBar` and `DataTable`.
3. Register it, and any sub-pages, in `PAGES` in `AdminApp.jsx`. The route, sidebar link, search entry and permission check follow from the config.

Check permissions with `can(session, 'orders.view')`. Never compare role names.

## Components

- **`DataTable`**: `columns` are `{ key, header, render, sortValue, align, sortable, primary }`. Optional `pageSize`. In a narrow panel each row becomes a labelled block (container queries, `stack="md" | "sm" | "never"`), with a "Sort by" menu in place of the header buttons. Short tables sort and page in the browser. Lists from the API pass `remote` (`sort`, `page`, `pages`, `total`, `onChange`) and show exactly the rows they receive. `wide` columns drop out where space is short.
- **`StatCard`**: formatted `value`, plus raw `current` and `previous` for the change. Changes are stated neutrally, because more is not always better. No earlier figure shows as that, never as an infinite rise.
- **`ChartCard`**: title, legend and a Chart/Table switch, so every plotted value is also available as text.
- **`TrendChart`**: hover, touch, or focus and use the arrow keys. Carbon is the current period and `--color-stone-500` the previous one. Yellow only fills and highlights, because it is too light on white to carry data.
- **`FilterBar`**: one row above everything it applies to.
- **`ActionDialog`**: confirmation for a sensitive action, with optional fields. It stays open and busy until the request ends, shows field errors, and closes on success. Name the action on the button; use `danger` for what can't be undone.
- **`AuditTrail`**: staff changes to one record, shown with `audit.view`.

## Products and stock (Module 12)

Pages: `products` (list), `products/new`, `products/:id`, `products/categories`, `products/brands`, `products/import-export`, `inventory`, `inventory/history`.

- **Status**: draft, published, archived. A draft needs a name and a category. Publishing also needs a sub-category, brand, description, SKU, price and the category's required specifications. There is no hard delete.
- **Specification form**: built from `SPEC_TEMPLATES` (`config/productDetail.js`) and the shop filters, so the form, the product page and the filters use the same fields. `REQUIRED_SPECS` adds what must be filled in to publish.
- **Variants**: up to 3 option types. SKU, regular and promotional price, low-stock level and stock live on each variant. Editing options keeps the data of variants that still exist. A variant with stock can't be removed.
- **Promotional price** must be below the regular price. The optional dates are Sri Lanka calendar days and apply to the whole product.
- **Warranty** starts as "to be confirmed". Nothing is assumed.
- **Stock** never changes through the product form or an import, only through an adjustment with a reason. Adjustments can't be edited. Branch tracking is optional and off; the two branch names are samples.
- **CSV**: one row per SKU. An import is checked first and shows each row as update, new draft or skipped. New SKUs are always drafts. Cells that a spreadsheet would run as a formula are neutralised on export.
- **Images** are checked in the browser, uploaded when the product is saved, and checked again by the server. They also appear in the media library.

## Orders, customers and repairs (Module 13)

Pages: `orders`, `orders/:reference`, `customers`, `customers/:id`, `repairs`, `repairs/:reference`.

- **Orders** move forward one step at a time. They can be cancelled, with a reason, until they are dispatched or ready for pickup. Returning the items to stock is a choice in that dialog. They go back to the exact variant that was ordered.
- **Payments**: staff record a received payment by its reference, never card details. A refund request needs a paid order, an amount up to the total and a reason. It only records the request: no money moves.
- **Printable summary**: "Print summary" prints `OrderPrint.jsx` and nothing else. It is marked as a sample and says it is not a tax invoice.
- **Customers**: suspending an account needs a reason and keeps all records. Order and repair history appear only with those permissions.
- **Photos** a customer sent with a repair request are private. Only staff with `repairs.view` can open them.
- **Repairs** follow the seven stages in `config/care.js`. Each step asks for what it needs: a technician, an inspection note, a sent quotation, the customer's reply, and a summary of the work. A declined quotation leads to "Ready for collection" without repair. A sent quotation can't be changed.

## Staff and settings (Module 17)

- **Staff and roles**: add people, change their role, suspend them (this signs them out everywhere). Nobody can change their own role or suspend themselves, and at least one active person must be able to manage staff. The page lists what each role allows.
- **Settings**: whether the website accepts orders, the ways to pay, and whether the records are samples. Turn "samples" off only when no sample product, price or order is left: it removes the sample labels everywhere.

## How a change is made

The API does this inside one database transaction for each change:

1. **Authorise** the action. Viewing and changing are separate permissions, and refunds have their own.
2. **Check the version**: every change sends the `version` it was based on. `409` means the record has changed since.
3. **Validate** the input and the workflow rule. `422` carries `fields` (messages by field id); `409` means the step is not allowed now.
4. **Write**, then add one audit entry: time, actor and role **from the session**, action, record, summary, reason. The request never names the actor. The log is append-only.

## Dashboard rules

- **Revenue** is the total of orders placed in the period. It leaves out cancelled orders and is before delivery fees and discounts. **Orders** includes cancelled orders. The owner should confirm both definitions.
- The range is in the URL (`?range=7d`, `?from=…&to=…`, `?compare=off`). Days are Sri Lanka time. The longest range is 366 days.
- The comparison is the same number of days immediately before. When a range ends today, the comparison stops at the same time of day.
- One day plots hours, up to 92 days plots days, longer plots calendar months.
- Low stock, open repairs and recent activity describe now and ignore the range. Each panel says so.
- Orders by status and the repair stages reuse `config/account.js` and `config/care.js`.

## Roles (proposed, for the owner to confirm)

| Role | Sees |
|---|---|
| Owner | Everything |
| Store manager | Everything except Staff and roles, and Settings |
| Sales staff | Dashboard without revenue, Orders (can update and cancel), Customers, Products, Inventory. No refunds, stock or product changes |
| Repair technician | Dashboard (repairs and stock), Repairs (can update), Inventory |

Change permissions: `products.manage`, `inventory.adjust`, `orders.manage`, `orders.refund`, `customers.manage`, `repairs.manage`. `audit.view` shows the audit log. Both are limited to the owner and store manager unless the table says otherwise.

"Preview as" in the profile menu shows each one. It exists only in a sample build.

## API

Every request, its permission and its answer are listed under "Staff" in [api.md](api.md).

## Sample data

In a sample build, orders and repairs are generated from the calendar date with a fixed seed, so a day always shows the same records and there is data up to today. References start with `SAMPLE-`, customers are "Sample customer 001" and so on, and products and prices come from the sample catalogue. The low-stock level (5), quotation amounts, technicians, branches and phone numbers are samples too. The development database has its own sample records (`database/seeds/seed.sql`).

## Not included

Real refunds, messages to customers (other than password links), editing a device's serial number in a repair, and live updates (use Refresh, or reload).
