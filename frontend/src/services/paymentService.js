/*
 * Hosted payment gateway integration points (Module 07).
 *
 * Card details are NEVER entered on, sent through or stored by this site.
 * The planned flow, once the provider is chosen and the backend exists:
 *
 *   1. POST /api/checkout/orders            -> { reference, status, payment }
 *      The server re-prices the cart, reserves stock, stores the order and,
 *      for a hosted method, creates a payment session with the provider.
 *      payment = { type: 'redirect', url }  (provider's hosted page)
 *              | { type: 'none' }           (bank transfer, cash on delivery, pay at store)
 *   2. The browser follows payment.url (followRedirect below).
 *   3. The provider returns the shopper to PAYMENT_RETURN_PATH with the
 *      order reference. The page asks GET /api/orders/:reference/payment;
 *      the server's answer comes from the provider's verified webhook, never
 *      from query parameters the browser could edit.
 *
 * While PAYMENT_GATEWAY.mode is 'mock', no redirect happens and payment is
 * reported as simulated.
 */

export const PAYMENT_GATEWAY = {
  mode: 'mock', // 'mock' | 'live' (live needs a provider and the backend)
  provider: null, // to be confirmed
};

/** Where the provider sends the shopper back (#/checkout/return?reference=...). */
export const PAYMENT_RETURN_PATH = '/checkout/return';

export const isHostedMethod = method => method?.kind === 'hosted';

/**
 * Continues payment for a placed order. Returns
 * { status: 'not-required' | 'simulated' | 'redirecting' }.
 * `navigate` is injectable for tests; live mode leaves the site.
 */
export function startPayment(order, { navigate = url => window.location.assign(url) } = {}) {
  const payment = order?.payment || { type: 'none' };
  if (payment.type === 'none') return { status: 'not-required' };
  if (PAYMENT_GATEWAY.mode !== 'live' || !payment.url) return { status: 'simulated' };
  const url = new URL(payment.url);
  if (url.protocol !== 'https:') throw new Error('Payment pages must use HTTPS.');
  navigate(url.toString());
  return { status: 'redirecting' };
}

/**
 * Reads the provider's return. Only the reference is trusted from the URL;
 * the outcome must be fetched from the server (GET /api/orders/:reference/payment).
 */
export function readPaymentReturn(search) {
  const reference = new URLSearchParams(search).get('reference');
  return reference && /^[A-Z0-9-]{4,40}$/.test(reference) ? { reference } : null;
}
