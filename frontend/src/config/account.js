/*
 * Customer account settings (Module 08): dashboard navigation, order and
 * repair progress stages, and form limits. Stage names describe progress
 * only; no timings or service levels are promised.
 */

/** Dashboard sections, in sidebar order. `path` is relative to /account. */
export const ACCOUNT_SECTIONS = [
  { id: 'overview', label: 'Overview', path: '', icon: 'layout' },
  { id: 'orders', label: 'Orders', path: 'orders', icon: 'package' },
  { id: 'repairs', label: 'Repairs', path: 'repairs', icon: 'wrench' },
  { id: 'wishlist', label: 'Wishlist', path: 'wishlist', icon: 'heart' },
  { id: 'addresses', label: 'Addresses', path: 'addresses', icon: 'map-pin' },
  { id: 'profile', label: 'Profile', path: 'profile', icon: 'user' },
  { id: 'security', label: 'Security', path: 'security', icon: 'shield' },
];

/** Pages reachable without signing in. */
export const AUTH_PAGES = ['sign-in', 'register', 'forgot-password', 'reset-password'];

/** Order progress. Pickup orders end with ready/collected instead of dispatch/delivery. */
export const ORDER_STAGES = {
  delivery: [
    { id: 'placed', label: 'Order placed' },
    { id: 'confirmed', label: 'Confirmed' },
    { id: 'packed', label: 'Packed' },
    { id: 'dispatched', label: 'Dispatched' },
    { id: 'delivered', label: 'Delivered' },
  ],
  pickup: [
    { id: 'placed', label: 'Order placed' },
    { id: 'confirmed', label: 'Confirmed' },
    { id: 'packed', label: 'Packed' },
    { id: 'ready-for-pickup', label: 'Ready for pickup' },
    { id: 'collected', label: 'Collected' },
  ],
};

export const ORDER_STATUS_LABELS = {
  placed: 'Placed', confirmed: 'Confirmed', packed: 'Packed', dispatched: 'Dispatched', delivered: 'Delivered',
  'ready-for-pickup': 'Ready for pickup', collected: 'Collected', cancelled: 'Cancelled',
};

/** Order list filters. */
export const ORDER_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'In progress', statuses: ['placed', 'confirmed', 'packed', 'dispatched', 'ready-for-pickup'] },
  { id: 'completed', label: 'Completed', statuses: ['delivered', 'collected'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['cancelled'] },
];

/** Repairs follow the ZEEDAT Care workflow (config/care.js). */
export { REPAIR_STAGES } from './care.js';

export const MAX_ADDRESSES = 10;
/** Mock sign-in throttling; the backend enforces the real limit per account and IP. */
export const MAX_SIGN_IN_ATTEMPTS = 5;
