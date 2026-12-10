# Customer accounts (Module 08)

This module covers sign-in, registration, password reset and a customer dashboard (overview, orders with tracking, repairs, wishlist, addresses, profile and security). Since Module 17 it works on the PHP API with a server session ([integration.md](integration.md)). A sample build uses a mock with the same functions.

## Routes (React Router)

| Route | Page | Access |
|---|---|---|
| `#/account/sign-in?next=` | Sign in | Signed-out (signed-in visitors go to `/account`) |
| `#/account/register?next=` | Create account | Signed-out |
| `#/account/forgot-password` | Request reset link | Anyone |
| `#/account/reset-password?token=` | Choose new password | Anyone with a valid link |
| `#/account` | Overview | Signed-in |
| `#/account/orders` | Order history with filters (all, in progress, completed, cancelled) | Signed-in |
| `#/account/orders/:reference` | Order details and tracking timeline | Signed-in |
| `#/account/repairs` | Service history with progress | Signed-in |
| `#/account/wishlist` | Wishlist (shared `WishlistContent`) | Signed-in |
| `#/account/addresses` | Saved Sri Lankan addresses | Signed-in |
| `#/account/profile` | Name, email, phone, marketing preference | Signed-in |
| `#/account/security` | Change password, sessions, two-step placeholder, account closure | Signed-in |

- `#/account/settings` redirects to the profile page.
- `RequireAuth` waits for the session check, then sends signed-out visitors to sign in with `?next=`.
- `safeNextPath()` only allows internal paths: no `//`, no protocol, no backslash, no control characters, and never sign-in or register again. This prevents open redirects.
- Account pages load lazily, as separate chunks.

## Files

| Area | Files |
|---|---|
| Config | `config/account.js`: sections, order and repair stages, filters, address and attempt limits |
| Mock data | `mocks/accountData.js`: preview account, sample addresses, orders and repairs |
| Mock backend | `mocks/mockAccountBackend.js` (in memory) |
| PHP adapter | `services/accountBackend.http.js`, `services/apiClient.js` |
| Boundary | `services/accountService.js`: picks the backend, builds order and repair views |
| Cart and wishlist sync | `services/accountSync.js` |
| State | `store/authStore.js`: status (also `unavailable`, when the server can't be reached) and profile, in memory only |
| Hooks | `hooks/useFormValidation.js`, `hooks/useAsyncData.js` (a 401 signs the customer out locally) |
| Utilities | `utils/timeline.js`, `utils/validation.js`, `utils/routes.js` (`signInHref`, `orderHref`, `resetPasswordHref`, `safeNextPath`) |
| Components | `components/account/AccountShell.jsx` (`RequireAuth`, `RedirectIfSignedIn`, `AccountLayout`, `AuthCard`, `usePageTitle`); `components/account/AccountParts.jsx` (`StatusBadge`, `ProgressTimeline`, `PasswordChecklist`, `AsyncSection`); `components/forms/AddressFields.jsx` (shared with checkout); `components/wishlist/WishlistContent.jsx` |
| Pages | `pages/account/AuthPages.jsx`, `OrderPages.jsx`, `SettingsPages.jsx` |
| Styles | `styles/account.css` (`ac-` prefix, tokens only, tested) |

## Dashboard

- **Desktop (1024px and up):** a sticky sidebar with avatar initials, name and email, seven sections, and Sign out. The current section has `aria-current="page"` and a carbon bar.
- **Phones and tablets:** a compact, horizontally scrolling section bar under the header, plus a Sign out button at the end of each page.
- The header account menu shows the greeting, account links and Sign out when signed in. The mobile menu shows "Signed in as …" and My account.
- **Overview:** counts for orders in progress, open repairs and saved items; the two latest orders; open repairs; the default address.
- **Orders:**
  - Each card shows the reference, date, item count, fulfilment, status badge, provisional total and a progress bar. The whole card is clickable.
  - Order details: a tracking timeline (`<ol>`, current step `aria-current="step"`, each state also written as hidden text); items with sample prices; provisional totals (delivery to be confirmed); the address with district and province; the payment method.
  - Delivery orders go Placed, Confirmed, Packed, Dispatched, Delivered. Pickup orders end with Ready for pickup and Collected. Cancelled orders show the stages they reached, then Cancelled.
- **Service history (`#/account/repairs`):** open and past ZEEDAT Care requests with details and the seven-stage timeline (Module 09, see `docs/care.md`).
- **Addresses:**
  - Add or edit in a modal using `AddressFields` (name, recipient, phone, street, line 2, city, district, province, postal code).
  - The first address becomes the default. "Set as default" moves the badge.
  - Delete asks for confirmation; deleting the default promotes another.
  - The limit is 10 addresses.
- **Profile:** changing the email requires the current password.
- **Security:**
  - Change password (current, new, confirm) with a live checklist.
  - A "where you're signed in" list and "Sign out of other devices".
  - Two-step verification marked "Not available yet".
  - Account closure: contact details to be confirmed.

## Forms and validation

- Validation runs on submit, then live. `ErrorSummary` receives focus and links to each field; fields show their error inline with `aria-invalid`. Server field errors (`ApiError.fields`) are shown until that field is edited.
- **Messages** say what to do, for example:
  - "Enter an email address like name@example.com."
  - "Use at least 10 characters."
  - "The passwords don't match. Type the same password twice."
  - "An account already uses this email. Sign in, or reset your password if you've forgotten it."
- **Sign-in failures** use one message whether or not the account exists. The rejected password is cleared and focus returns to it. After 5 failures sign-in is blocked for 15 minutes.
- **Forgot password** gives the same answer for unknown emails. Reset links are single-use and expire after 30 minutes; a used link shows an expired state.
- **Passwords:**
  - New passwords need 10–128 characters with letters and numbers. `PasswordField` has a Show/Hide toggle and the correct `autocomplete` (`current-password` or `new-password`).
  - Registration requires accepting the terms; the terms page is still to be confirmed. The marketing opt-in is unchecked by default.

## Security model

### Sample build (mock)

- Passwords exist only in the mock backend's memory. They are **never** written to `localStorage` or `sessionStorage` (tested).
- The profile lives in Zustand memory.
- To survive a reload, the mock keeps `{ userId }` in `sessionStorage` (`zeedat.mock-session.v1`). This stands in for the session cookie; it is not a credential.
- Accounts and edits last until the page reloads. The sample account always exists.
- **Preview login:** `customer@example.com` / `Preview2026` (public, documented, mock only).

### API

**Session handling**
- **Cookie:** the session id travels in a cookie set by PHP with `HttpOnly`, `Secure`, `SameSite=Lax` and `Path=/`. JavaScript never sees a token. There is no `Authorization` header and nothing in web storage.
- **Requests:** the site and `/api` share one origin, so the browser attaches the cookie.
- **Sign-in** starts a new session, and so does a password change.
- **Session lifetime:** "Keep me signed in" lengthens the server-side session lifetime only.

**CSRF**
- Writes send `X-CSRF-Token`. The token comes from `GET /auth/csrf` or a response header and is kept in memory.
- After a `419` the client fetches a new token and repeats the request once.

**Passwords and reset links**
- The server stores `password_hash()` results only, limits attempts per account and address, and answers the same for unknown emails.
- Reset links work once, for 30 minutes. Using one ends every session of the account.

**Endpoints** are listed under "Customers" in [api.md](api.md).

## Integration with other modules

- **Checkout (Module 07):** signed-in customers get their contact details and default address prefilled. The server links an order to the signed-in customer. The confirmation page offers "View my orders".
- **Cart and wishlist:** saved to the account while signed in (rules in [integration.md](integration.md)). The comparison stays in the browser.

## Tests

- `tests/account.test.js` (13 tests) covers:
  - validation messages and safe redirects;
  - routes and page titles;
  - timelines (current, finished, cancelled);
  - that the mock backend matches the PHP adapter's interface;
  - sign-in: the generic failure message, lockout, and that no password is ever in a profile;
  - registration, profile changes and email changes (which need the current password);
  - password reset: single-use links, sessions ending after a reset, and the same answer for unknown emails;
  - addresses: default handling and the limit;
  - order views: provisional totals and 404s;
  - recording checkout orders, with guest orders excluded;
  - the auth store, and that no credentials go into web storage;
  - the API client: same-origin cookies, CSRF on writes, error mapping, network errors.
- The browser check (65 steps) covers:
  - the guard and `next`; sign-in errors and lockout messaging; the password toggle; no secrets in storage;
  - order filters, tracking, cancelled and unknown orders;
  - overview, repairs and wishlist;
  - address add, default and delete;
  - profile and security forms; the reset flow, including reuse of a link; an unsafe `next`;
  - checkout prefill and the new order in history; registration;
  - the session surviving a reload;
  - phone layouts, and no console errors.
