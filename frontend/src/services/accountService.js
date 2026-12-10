/*
 * Customer account boundary. Pages and stores call these functions only:
 *   services/accountBackend.http.js  the PHP API (server sessions, docs/accounts.md)
 *   mocks/mockAccountBackend.js      sample data, in memory
 * Both share one interface and throw ApiError for failures.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { mockAccountBackend } from '../mocks/mockAccountBackend.js';
import { httpAccountBackend } from './accountBackend.http.js';
import { ORDER_STAGES, ORDER_STATUS_LABELS } from '../config/account.js';
import { ensureProducts, getProductById } from './productService.js';
import { findFulfilment, findPaymentMethod } from './checkoutService.js';
import { toRepairView } from '../utils/repairView.js';
import { buildTimeline } from '../utils/timeline.js';
import { findVariantById, defaultVariant, variantLabel } from '../utils/variants.js';

const backend = SAMPLE_MODE ? mockAccountBackend : httpAccountBackend;
export const isMockAccountBackend = SAMPLE_MODE;

export const getSession = () => backend.getSession();
export const signIn = body => backend.signIn(body);
export const signOut = () => backend.signOut();
export const register = body => backend.register(body);
export const requestPasswordReset = body => backend.requestPasswordReset(body);
export const checkResetToken = token => backend.checkResetToken(token);
export const resetPassword = body => backend.resetPassword(body);
export const changePassword = body => backend.changePassword(body);
export const updateProfile = body => backend.updateProfile(body);
export const listAddresses = () => backend.listAddresses();
export const saveAddress = address => backend.saveAddress(address);
export const deleteAddress = id => backend.deleteAddress(id);
export const setDefaultAddress = id => backend.setDefaultAddress(id);
export const listSessions = () => backend.listSessions();
export const signOutOtherSessions = () => backend.signOutOtherSessions();

/* ---------- Orders ---------- */

/**
 * Display shape of an order: labels, timeline and lines. The server sends the
 * names, prices and totals stored with the order; a sample order takes what it
 * lacks from the sample catalogue.
 */
export function toOrderView(order, address = null) {
  const lines = order.lines.map((line, index) => {
    const product = getProductById(line.productId);
    const variant = product ? findVariantById(product, line.variantId) || defaultVariant(product) : null;
    const unitPrice = typeof line.unitPrice === 'number' ? line.unitPrice : variant?.price ?? null;
    return {
      key: line.id || `${line.productId}-${index}`,
      productId: line.productId,
      product,
      name: line.name || product?.name || 'Product no longer listed',
      option: line.option || (product && variant ? variantLabel(product, variant) : null),
      quantity: line.quantity,
      unitPrice,
      total: line.total ?? (unitPrice === null ? null : unitPrice * line.quantity),
    };
  });
  const subtotal = lines.reduce((sum, line) => sum + (line.total || 0), 0);
  const stages = ORDER_STAGES[order.fulfilment] || ORDER_STAGES.delivery;
  return {
    ...order,
    statusLabel: ORDER_STATUS_LABELS[order.status] || order.status,
    fulfilmentLabel: findFulfilment(order.fulfilment)?.label || order.fulfilment,
    paymentLabel: findPaymentMethod(order.paymentMethod)?.label || 'To be confirmed',
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    lines,
    address,
    totals: order.totals || {
      subtotal, discount: order.discount || 0, discountLabel: order.discountLabel || null, deliveryFee: null,
      total: subtotal - (order.discount || 0), currency: 'LKR', feesPending: true,
    },
    timeline: buildTimeline(stages, order.history),
    isSample: order.isSample ?? true,
  };
}

/** Loads the products of order lines, for their links. An order is shown without them too. */
const ensureLineProducts = orders => ensureProducts(orders.flatMap(order => order.lines.map(line => line.productId).filter(Boolean))).catch(() => {});

export async function listOrders() {
  const { orders } = await backend.listOrders();
  await ensureLineProducts(orders);
  return orders.map(order => toOrderView(order)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getOrder(reference) {
  const { order, address } = await backend.getOrder(reference);
  await ensureLineProducts([order]);
  return toOrderView(order, address);
}

/* ---------- Repairs ---------- */

export async function listRepairs() {
  const { repairs } = await backend.listRepairs();
  return repairs
    .map(toRepairView)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Sample data only: stores an order placed at checkout in the signed-in customer's
 * history. The server links orders to the session's customer itself.
 */
export function recordCheckoutOrder(order) {
  if (!SAMPLE_MODE || !order?.request?.customer?.customerId) return;
  const { request } = order;
  mockAccountBackend.recordOrder({
    reference: order.reference,
    createdAt: order.createdAt,
    fulfilment: request.fulfilment.method,
    addressId: null,
    address: request.fulfilment.address ? { ...request.fulfilment.address, label: 'Delivery address' } : null,
    paymentMethod: request.paymentMethod,
    status: 'placed',
    history: [{ status: 'placed', at: order.createdAt }],
    discount: order.quote.discount,
    discountLabel: order.quote.discountLabel,
    lines: order.quote.lines.map(line => ({ productId: line.productId, variantId: line.variant?.id || null, quantity: line.quantity, unitPrice: line.unitPrice })),
  });
}
