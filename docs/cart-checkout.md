# Shopping cart and checkout (Module 07)

This module covers the cart, the mini cart drawer, guest checkout and the order confirmation. Since Module 17 the PHP API prices the cart and stores the orders ([integration.md](integration.md)). No card details are ever collected and no online payment is connected.

Totals stay **provisional**, because delivery fees are not confirmed and ZEEDAT confirms the final amount before any payment.

## Routes

| Route | Page | Notes |
|---|---|---|
| `#/cart` | `pages/CartPage.jsx` | `cartHref()` |
| `#/checkout` | `pages/CheckoutPage.jsx` | `checkoutHref()` |
| `#/checkout/confirmation/:reference` | `pages/OrderConfirmationPage.jsx` | `orderConfirmationHref(ref)` |
| `#/checkout/return?reference=` | same page | Where a hosted payment provider returns the shopper (`PAYMENT_RETURN_PATH`) |

The mini cart is a drawer rendered by `MainLayout`. The header cart button and the "View cart" action on add-to-cart toasts open it, and it closes on navigation. The comparison tray is hidden on the cart, checkout and confirmation pages.

## Files

| Area | Files |
|---|---|
| State | `store/cartStore.js` (Zustand, lines persisted); `store/checkoutStore.js` (checkout details, memory only) |
| Pricing | `services/cartService.js` (`resolveCartLine`, `quoteCart` for a first figure, `requestQuote` and `applyServerQuote` for the server's), `hooks/useCartQuote.js` |
| Discounts | `services/discountService.js` (asks the server; `DEMO10` in a sample build) |
| Checkout | `services/checkoutService.js` (config, validation, order request, `placeOrder`, confirmation) |
| Payment | `services/paymentService.js` (hosted gateway integration points) |
| Mock config | `mocks/checkoutConfig.js` (illustrative delivery and payment options, sample code `DEMO10`) |
| Address data | `config/sriLanka.js` (9 provinces, 25 districts, phone normalisation, postal codes) |
| Validation | `utils/validation.js` (shared with Module 08) |
| Components | `components/cart/` (`CartLineItem`, `OrderTotals`, `DiscountCodeForm`, `FulfilmentPicker`, `MiniCart`, `EmptyCart`, `cartActions.js`), `components/checkout/` (`CheckoutStep`, `CheckoutForms`), `components/forms/AddressFields.jsx` |
| Design system | `ChoiceGroup`, `PasswordField`, `ErrorSummary` (see `docs/design-system.md`) |
| Styles | `styles/cart.css` (`ck-` prefix, tokens only, tested) |

## Cart

- **Stored data.** `localStorage` key `zeedat.cart.v2` holds lines `{ key, productId, variantId, option, quantity }`. It never stores prices, stock or totals. v1 lines migrate on load. A legacy line with only an option label stays visible so the shopper can fix or remove it.
- **Server prices.** `useCartQuote` sends ids and quantities to `POST /cart/quote` after each change and shows the answer. Figures are dimmed while it waits, and checkout can't continue on an unconfirmed quote.
- **First figure.** Until then every view prices from the loaded product records. `resolveCartLine` checks that the product exists, that the exact variant can be ordered (LKR price, orderable availability), and that the quantity is between 1 and 10 (fewer if a `stockQuantity` is ever supplied). Each problem comes with a plain message, and checkout stays blocked until every line is valid.
- **Editing.** Quantity uses the shared stepper, with the product name in its accessible labels. Products with several variants get an option select; changing the option merges with an existing line for that variant, and is refused when the merged quantity would pass the limit. Remove shows a toast with Undo, which restores the line in place.
- **Summary.**
  - Subtotal with the item count.
  - Discount code: checked asynchronously, with errors on the field and the result announced. `DEMO10` is a labelled sample.
  - Delivery or store pickup (`ChoiceGroup`), each showing "Fee to be confirmed".
  - Delivery estimate placeholder: "to be confirmed". For pickup, the store is to be confirmed.
  - **Provisional total**, with a note that ZEEDAT confirms the final amount before payment.
- The discount code and the delivery/pickup choice last for the current visit only.
- **Empty state.** Links to shop all products, Smartphones and the wishlist.

## Checkout

The guest checkout has four steps. The current step is open; finished steps show a summary and an Edit button; later steps show only their title. A progress bar marks the current step with `aria-current="step"`. When a step opens, its heading takes focus.

1. **Contact.**
   - Full name, email, and a Sri Lankan mobile number (`077 123 4567`, `+94 77 …`; normalised to `+94XXXXXXXXX`).
   - Guests see a sign-in link that returns to checkout (`signInHref('/checkout')`).
   - Signed-in customers get their details prefilled (Module 08). Typed values are never overwritten.
2. **Delivery.**
   - Delivery or pickup choice.
   - For delivery, `AddressFields` collects: recipient (defaults to the contact name), house number and street, optional apartment or landmark, city or town, and district (select). The province is shown, derived from the district. Also an optional 5-digit postal code, the fixed country "Sri Lanka", and optional delivery notes.
   - Pickup needs no address.
   - Switching to a delivery method that doesn't allow the chosen payment method clears the payment choice.
3. **Payment method.**
   - Radio cards filtered by fulfilment: card (hosted), bank transfer, cash on delivery (delivery only), pay at the store (pickup only). They are labelled as samples until ZEEDAT confirms them.
   - Choosing card explains that details are entered on the provider's secure page. **There are no card fields anywhere** (tested).
4. **Review.**
   - Items, totals and any blocking problem.
   - "Place order" or "Place order and pay", locked against double submission.

Validation runs when a step is submitted, then live as the shopper fixes fields. An `ErrorSummary` lists every error as a link to its field and receives focus. Fields are marked `aria-invalid` and show their message inline.

On phones the order summary collapses into a disclosure at the top; from 1024px it is a sticky sidebar.

The checkout details live in **memory only** because they are personal data. A refresh keeps the cart but restarts the details.

## Order placement and confirmation

1. `buildOrderRequest()` builds the `POST /checkout/orders` body. It contains product and variant ids, quantities, normalised contact details, the address with province and `LK`, the payment method and the discount code. It contains **no prices, totals or card data** (tested).
2. `placeOrder()` adds the total the shopper saw and an `Idempotency-Key`. The server prices the order again, locks and reduces the stock, and answers with a receipt. It refuses with `409` when the cart, the stock or the total changed, and checkout shows the new figures. In a sample build the order is simulated (`SAMPLE-XXXXXXXX`).
3. `startPayment()` (mock mode) reports `simulated` for card and `not-required` for offline methods. It never redirects.
4. `toConfirmation()` keeps a minimal copy for this tab in `sessionStorage` (`zeedat.order-confirmations.v1`, last 3 orders): reference, first name, city and district, the method labels, and lines with prices. It keeps **no street address, email or phone**.
5. The cart and the checkout details are cleared.

The confirmation page shows:
- the reference and the time it was placed;
- while the store's records are samples, a notice that it is a test order and not a receipt;
- a "Send order on WhatsApp" button, once a business number is set (see below);
- "What happens next" (confirmation by ZEEDAT; payment; delivery timing to be confirmed);
- the items and provisional totals.

Unknown or expired references show an explanation with links to My orders and the shop.

## Order requests on WhatsApp

Until a payment provider is connected, the shopper places the order with an offline way to pay (bank transfer, cash on delivery, or pay at the store) and WhatsApp opens with the order written as a message to ZEEDAT's number.

- The order is stored and the stock taken **before** WhatsApp opens, so staff see it under Orders even if the message is never sent. `openWhatsApp()` opens the chat as soon as the order is stored; a browser may block that, so the confirmation page keeps the button. Staff work from that record, not from figures in the message, which the sender can edit.
- `whatsappOrderHref()` (`utils/whatsapp.js`) writes the message: reference, first name, items, total, delivery area or pickup, and way to pay. It never includes the street address, phone or email. Test orders start with "TEST ORDER".
- It is a click-to-chat link: the shopper presses send in WhatsApp. Sending without the shopper needs the WhatsApp Business API and a new backend module.
- The number is set in the admin under Website content, Contact and social media (or `VITE_WHATSAPP_NUMBER`). Without one, the button and the checkout hint are hidden.

## Hosted payment gateway (prepared)

`services/paymentService.js` sets `PAYMENT_GATEWAY = { mode: 'mock', provider: null }`. The live flow:

1. `POST /checkout/orders`. The server re-prices, reserves stock, stores the order (idempotently) and creates a payment session with the provider. It returns `{ reference, status, payment: { type: 'redirect', url } | { type: 'none' } }`.
2. `startPayment()` follows only `https:` URLs.
3. The provider returns the shopper to `#/checkout/return?reference=…`. `readPaymentReturn()` trusts only the reference, which must match `[A-Z0-9-]{4,40}`.
4. The page asks for the payment status (endpoint to be added with the provider). The outcome comes from the provider's **verified webhook** on the server, never from URL parameters.

The provider, fees, delivery areas and timings, the pickup store and payment instructions all need business confirmation.

## Tests

- `tests/cart-checkout.test.js` (12 tests) covers:
  - cart migration and sanitising, and that prices are never stored;
  - quote failures and their messages;
  - the LKR subtotal, sample discount, unknown fees and provisional flags;
  - store eligibility, in-place variant merging, quantity limits and Undo;
  - discount code checks (normalisation, invalid codes, abort);
  - Sri Lanka reference data and phone normalisation;
  - step validation, and payment method by fulfilment;
  - that the mock config invents no fees, timings or locations;
  - the order request (no prices or card data), mock placement, no redirect in mock mode, and the minimal confirmation copy;
  - checkout steps and prefill, and that drafts are never persisted;
  - the routes, and that the checkout UI has no card fields.
- The browser check (67 steps, headless Edge, 1280px and 390px) covers:
  - the empty cart and mini cart, with focus, Escape and the header button;
  - quantity, option change, discount codes (invalid and valid), pickup, and remove with Undo;
  - persistence across a reload;
  - checkout validation and error-summary links, and the address and province fields;
  - payment rules, the hosted-card note, review and confirmation;
  - the confirmation surviving a reload, and that it holds no personal address;
  - the pickup flow and payment reset;
  - phone layouts, and no console errors.
