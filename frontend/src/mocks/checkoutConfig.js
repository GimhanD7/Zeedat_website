/*
 * ILLUSTRATIVE checkout configuration for UI development (Module 07).
 * None of this is a ZEEDAT policy: delivery areas, fees, timings, pickup
 * locations, accepted payment methods and discount codes are all to be
 * confirmed by the business. Unknown values are null and the UI shows
 * "to be confirmed". services/checkoutService.js is the only reader; the
 * future API (GET /api/checkout/config) replaces this file.
 */

export const SAMPLE_CHECKOUT_CONFIG = {
  isSample: true,
  currency: 'LKR',
  fulfilment: [
    {
      id: 'delivery',
      label: 'Home delivery',
      description: 'Delivered to an address in Sri Lanka.',
      fee: null, // to be confirmed
      estimate: null, // to be confirmed
      requiresAddress: true,
    },
    {
      id: 'pickup',
      label: 'Store pickup',
      description: 'Collect your order from a ZEEDAT store.',
      fee: null,
      estimate: null,
      location: null, // store address to be confirmed
      requiresAddress: false,
    },
  ],
  payment: [
    {
      id: 'card',
      label: 'Card payment',
      kind: 'hosted', // card details are entered on the payment provider's page, never here
      description: 'Pay by debit or credit card on our payment provider’s secure page.',
      fulfilment: ['delivery', 'pickup'],
    },
    {
      id: 'bank-transfer',
      label: 'Bank transfer',
      kind: 'offline',
      description: 'Pay by bank transfer. Payment instructions are to be confirmed.',
      fulfilment: ['delivery', 'pickup'],
    },
    {
      id: 'cash-on-delivery',
      label: 'Cash on delivery',
      kind: 'offline',
      description: 'Pay the courier when your order arrives.',
      fulfilment: ['delivery'],
    },
    {
      id: 'pay-at-store',
      label: 'Pay at the store',
      kind: 'offline',
      description: 'Pay when you collect your order.',
      fulfilment: ['pickup'],
    },
  ],
};

/** Sample discount codes, so the code field's states can be exercised. Not real offers. */
export const SAMPLE_DISCOUNT_CODES = [
  { code: 'DEMO10', type: 'percent', value: 10, label: 'Sample discount (10%)' },
];
