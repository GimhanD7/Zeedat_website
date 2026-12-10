/*
 * Order, customer and repair workflow for staff (Module 13). Order stages and
 * repair stages stay in config/account.js and config/care.js, so staff and
 * customers see the same steps. The rules below are PROPOSED and shared by the
 * interface and the mock backend. The PHP API must enforce its own copy.
 */
import { ORDER_STAGES } from './account.js';
import { REPAIR_STAGES } from './care.js';

export const PAYMENT_STATUSES = [
  { value: 'awaiting', label: 'Awaiting payment' },
  { value: 'due', label: 'Due on handover' },
  { value: 'paid', label: 'Paid' },
  { value: 'refund-requested', label: 'Refund requested' },
  { value: 'not-charged', label: 'Not charged' },
];
export const paymentStatusLabel = value => PAYMENT_STATUSES.find(item => item.value === value)?.label || value;

export const CANCEL_REASONS = [
  { value: 'customer-request', label: 'Customer asked to cancel' },
  { value: 'out-of-stock', label: 'Item is not available' },
  { value: 'payment', label: 'Payment was not received' },
  { value: 'duplicate', label: 'Duplicate order' },
  { value: 'other', label: 'Another reason' },
];
export const REFUND_REASONS = [
  { value: 'cancelled', label: 'Order was cancelled' },
  { value: 'returned', label: 'Item was returned' },
  { value: 'faulty', label: 'Item is faulty or wrong' },
  { value: 'other', label: 'Another reason' },
];
export const optionLabel = (list, value) => list.find(item => item.value === value)?.label || value;

/** The next step for an order, or null. Orders only move forward, one step at a time. */
export function nextOrderStatus(order) {
  const stages = ORDER_STAGES[order.fulfilment] || ORDER_STAGES.delivery;
  const index = stages.findIndex(stage => stage.id === order.status);
  return index < 0 ? null : stages[index + 1] || null;
}
/** Once an order has left the store (or is waiting at the counter) it needs a return, not a cancellation. */
export const canCancelOrder = order => ['placed', 'confirmed', 'packed'].includes(order.status);
export const canRequestRefund = order => order.paymentStatus === 'paid';
export const canRecordPayment = order => ['awaiting', 'due'].includes(order.paymentStatus) && order.status !== 'cancelled';

export const CUSTOMER_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
];

export const APPROVAL_LABELS = { none: 'No quotation yet', draft: 'Quotation not sent', waiting: 'Waiting for the customer', approved: 'Approved', declined: 'Declined' };

/**
 * What can happen next to a repair: { stage, blocked }, where `blocked` says
 * what is missing. Sending the quotation and recording the reply move the
 * repair through "Customer Approval", so those stages have no plain button.
 */
export function nextRepairStep(repair) {
  const label = id => REPAIR_STAGES.find(stage => stage.id === id).label;
  const step = (id, blocked = null) => ({ stage: id, label: label(id), blocked });
  switch (repair.status) {
    case 'request-received': return step('device-inspection', repair.technicianId ? null : 'Assign a technician first.');
    case 'device-inspection': return step('quotation-pending', repair.notes.length ? null : 'Add an inspection note first.');
    case 'quotation-pending': return step('customer-approval', 'Send the quotation to move on.');
    case 'customer-approval':
      if (repair.approval === 'approved') return step('repair-in-progress');
      if (repair.approval === 'declined') return step('ready-for-collection');
      return step('repair-in-progress', 'Record the customer’s reply first.');
    case 'repair-in-progress': return step('ready-for-collection');
    case 'ready-for-collection': return step('completed');
    default: return null;
  }
}
/** Moving to this stage asks for a summary of the work, kept as the service record. */
export const needsWorkSummary = (repair, stage) => repair.status === 'repair-in-progress' && stage === 'ready-for-collection';
export const canCancelRepair = repair => !['ready-for-collection', 'completed', 'cancelled'].includes(repair.status);
export const canQuote = repair => ['device-inspection', 'quotation-pending'].includes(repair.status);
