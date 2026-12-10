/*
 * ILLUSTRATIVE account data for UI development (Module 08). Fictional
 * customer, addresses, orders and repairs. Product lines point at the sample
 * catalogue; prices are re-read from it and labelled "Sample price".
 *
 * PREVIEW_ACCOUNT is a public, documented preview login for the mock backend
 * only. It is not a secret and does not exist on any server.
 */

export const PREVIEW_ACCOUNT = { email: 'customer@example.com', password: 'Preview2026' };

export const SAMPLE_CUSTOMER = {
  id: 'cust-sample-1',
  firstName: 'Sample',
  lastName: 'Customer',
  email: PREVIEW_ACCOUNT.email,
  phone: '+94771234567',
  marketingEmails: false,
  createdAt: '2026-03-14T09:30:00+05:30',
  passwordChangedAt: '2026-03-14T09:30:00+05:30',
};

export const SAMPLE_ADDRESSES = [
  { id: 'addr-1', label: 'Home', recipient: 'Sample Customer', phone: '+94771234567', line1: '12 Sample Road', line2: '', city: 'Sample Town', district: 'Colombo', postalCode: '10100', isDefault: true },
  { id: 'addr-2', label: 'Office', recipient: 'Sample Customer', phone: '+94112345678', line1: '4th Floor, 45 Example Avenue', line2: 'Near the clock tower', city: 'Example City', district: 'Kandy', postalCode: '20000', isDefault: false },
];

/**
 * history: completed stages with times (ISO); the last entry is the current status.
 * lines reference the sample catalogue ({ productId, variantId, quantity }).
 */
export const SAMPLE_ORDERS = [
  {
    reference: 'SAMPLE-7Q2M41KD',
    createdAt: '2026-11-28T14:12:00+05:30',
    fulfilment: 'delivery',
    addressId: 'addr-1',
    paymentMethod: 'card',
    status: 'dispatched',
    history: [
      { status: 'placed', at: '2026-11-28T14:12:00+05:30' },
      { status: 'confirmed', at: '2026-11-28T16:40:00+05:30' },
      { status: 'packed', at: '2026-11-29T10:05:00+05:30' },
      { status: 'dispatched', at: '2026-11-29T15:30:00+05:30', note: 'Courier and tracking details to be confirmed.' },
    ],
    lines: [
      { productId: 's-001', variantId: 's-001-graphite-256-gb', quantity: 1 },
      { productId: 's-012', variantId: null, quantity: 2 },
    ],
  },
  {
    reference: 'SAMPLE-3HX9PL20',
    createdAt: '2026-10-02T11:20:00+05:30',
    fulfilment: 'pickup',
    addressId: null,
    paymentMethod: 'pay-at-store',
    status: 'collected',
    history: [
      { status: 'placed', at: '2026-10-02T11:20:00+05:30' },
      { status: 'confirmed', at: '2026-10-02T13:00:00+05:30' },
      { status: 'packed', at: '2026-10-03T09:45:00+05:30' },
      { status: 'ready-for-pickup', at: '2026-10-03T12:00:00+05:30' },
      { status: 'collected', at: '2026-10-04T17:15:00+05:30' },
    ],
    lines: [{ productId: 's-005', variantId: null, quantity: 1 }],
  },
  {
    reference: 'SAMPLE-8VN5TR6C',
    createdAt: '2026-08-19T19:02:00+05:30',
    fulfilment: 'delivery',
    addressId: 'addr-2',
    paymentMethod: 'bank-transfer',
    status: 'cancelled',
    history: [
      { status: 'placed', at: '2026-08-19T19:02:00+05:30' },
      { status: 'cancelled', at: '2026-08-20T10:00:00+05:30', note: 'Cancelled at your request.' },
    ],
    lines: [{ productId: 's-031', variantId: null, quantity: 1 }],
  },
];

export { SAMPLE_REPAIRS } from './careData.js';
