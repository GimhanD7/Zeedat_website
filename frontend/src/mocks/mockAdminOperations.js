/*
 * MOCK order, customer and repair endpoints (Module 13), over the sample
 * records in mocks/adminDb.js. Each action authorises, checks the record's
 * version and the workflow rule, writes, and adds an audit entry: the same
 * steps the PHP API must do inside one database transaction.
 */
import { CANCEL_REASONS, canCancelOrder, canCancelRepair, canQuote, canRecordPayment, canRequestRefund, needsWorkSummary, nextOrderStatus, nextRepairStep, optionLabel, paymentStatusLabel, REFUND_REASONS } from '../config/adminOperations.js';
import { ORDER_STATUS_LABELS } from '../config/account.js';
import { isRepairOpen, repairStageLabel } from '../config/care.js';
import { ApiError } from '../services/apiClient.js';
import { can } from '../config/admin.js';
import { parseAmount } from '../utils/adminProduct.js';
import { paginate } from '../utils/pageOf.js';
import { sortRows } from '../utils/tableSort.js';
import { SAMPLE_CHECKOUT_CONFIG } from './checkoutConfig.js';
import { audit, checkVersion, customerRows, db, findCustomer, findOrder, findRepair, HISTORY_DAYS, invalid, need, nextId, notFound, pause, recentOrders, recentRepairs, session, technicians } from './adminDb.js';
import { moveStock } from './mockAdminCatalogue.js';

const text = value => String(value ?? '').trim();
const matches = (query, ...fields) => { const words = text(query).toLowerCase().split(/\s+/).filter(Boolean); const all = fields.join(' ').toLowerCase(); return words.every(word => all.includes(word)); };
const sortOf = value => { const [key, direction] = String(value || '').split(':'); return key ? { key, direction } : null; };
const daysOf = value => Math.min(HISTORY_DAYS, Math.max(1, Number(value) || 30));
const now = () => new Date().toISOString();
const copy = value => structuredClone(value);
const refuse = message => new ApiError(409, 'not-allowed', message);
const technicianName = id => technicians.find(item => item.id === id)?.name || null;

const orderRow = order => ({
  reference: order.reference, createdAt: order.createdAt, customer: order.customer, customerId: order.customerId, itemCount: order.itemCount, total: order.total, currency: order.currency, fulfilment: order.fulfilment,
  status: order.status, statusLabel: ORDER_STATUS_LABELS[order.status], paymentStatus: order.paymentStatus, paymentLabel: paymentStatusLabel(order.paymentStatus),
});
const repairRow = repair => ({
  reference: repair.reference, createdAt: repair.createdAt, customer: repair.customer, customerId: repair.customerId, device: repair.device, deviceType: repair.deviceType, topic: repair.topic,
  status: repair.status, statusLabel: repairStageLabel(repair.status), technician: technicianName(repair.technicianId), approval: repair.approval, completion: repair.completion,
});

/** Contact details come from the customer record, so staff always see the current ones. */
function contactOf(id) {
  const { name, email, phone, status } = findCustomer(id);
  return { id, name, email, phone, status };
}
function orderView(order) {
  const method = SAMPLE_CHECKOUT_CONFIG.payment.find(item => item.id === order.paymentMethod);
  return { ...copy(order), ...orderRow(order), paymentMethodLabel: method?.label || order.paymentMethod, contact: contactOf(order.customerId), isSample: true };
}
function repairView(repair) {
  const previous = recentRepairs(HISTORY_DAYS).filter(item => item.customerId === repair.customerId && item.reference !== repair.reference && item.completion).reverse().map(repairRow);
  return { ...copy(repair), ...repairRow(repair), contact: contactOf(repair.customerId), technicians: copy(technicians), previous, isSample: true };
}

function editOrder(reference, version) {
  const found = findOrder(reference);
  if (!found) throw notFound('order');
  checkVersion(found, version);
  return copy(found);
}
function editRepair(reference, version) {
  const found = findRepair(reference);
  if (!found) throw notFound('repair request');
  checkVersion(found, version);
  return copy(found);
}
const step = (record, status, note = null) => { record.status = status; record.history.push({ status, at: now(), by: session().user.name, note: text(note) || null }); };

const orderActions = {
  advance(order, { note }) {
    need('orders.manage');
    const next = nextOrderStatus(order);
    if (!next) throw refuse('This order has no next step.');
    step(order, next.id, note);
    return [`Status changed to ${next.label}`];
  },
  payment(order, { reference }) {
    need('orders.manage');
    if (!canRecordPayment(order)) throw refuse('This order is not waiting for payment.');
    if (text(reference).length < 3) throw invalid({ reference: 'Enter a payment or receipt reference.' });
    order.paymentStatus = 'paid';
    order.paymentReference = text(reference);
    return [`Recorded payment, reference ${text(reference)}`];
  },
  cancel(order, { reason, note, restock }) {
    need('orders.manage');
    if (!canCancelOrder(order)) throw refuse('This order can no longer be cancelled.');
    if (!CANCEL_REASONS.some(item => item.value === reason)) throw invalid({ reason: 'Choose a reason.' });
    if (reason === 'other' && text(note).length < 5) throw invalid({ note: 'Explain the reason in a few words.' });
    const label = optionLabel(CANCEL_REASONS, reason);
    step(order, 'cancelled', [label, text(note)].filter(Boolean).join('. '));
    if (order.paymentStatus !== 'paid') order.paymentStatus = 'not-charged';
    if (restock) {
      for (const line of order.lines) {
        const product = db.products.get(line.productId);
        if (product) moveStock(product, product.variants[0], { change: line.quantity, reason: 'order-cancelled', note: order.reference });
      }
    }
    return [`Cancelled the order${restock ? ' and returned the items to stock' : ''}`, label];
  },
  refund(order, { amount, reason, note }) {
    need('orders.refund');
    if (!canRequestRefund(order)) throw refuse('Only a paid order can have a refund request.');
    const value = parseAmount(String(amount ?? ''));
    const fields = {};
    if (!(value > 0)) fields.amount = 'Enter an amount above zero.';
    else if (value > order.total) fields.amount = 'The refund can’t be more than the order total.';
    if (!REFUND_REASONS.some(item => item.value === reason)) fields.reason = 'Choose a reason.';
    if (reason === 'other' && text(note).length < 5) fields.note = 'Explain the reason in a few words.';
    if (Object.keys(fields).length) throw invalid(fields);
    order.paymentStatus = 'refund-requested';
    order.refund = { amount: value, reasonLabel: optionLabel(REFUND_REASONS, reason), note: text(note) || null, requestedAt: now(), by: session().user.name };
    return [`Requested a refund of LKR ${value.toLocaleString('en')}`, order.refund.reasonLabel];
  },
  'withdraw-refund'(order) {
    need('orders.refund');
    if (order.paymentStatus !== 'refund-requested') throw refuse('There is no refund request to withdraw.');
    order.paymentStatus = 'paid';
    order.refund = null;
    return ['Withdrew the refund request'];
  },
};

const repairActions = {
  assign(repair, { technicianId }) {
    const name = technicianName(technicianId);
    if (!name) throw invalid({ technicianId: 'Choose a technician.' });
    if (!isRepairOpen(repair.status)) throw refuse('This repair is closed.');
    repair.technicianId = technicianId;
    return [`Assigned to ${name}`];
  },
  note(repair, { text: body }) {
    if (text(body).length < 10 || text(body).length > 1000) throw invalid({ note: 'Write 10 to 1,000 characters.' });
    repair.notes.push({ id: nextId('note'), at: now(), by: session().user.name, text: text(body) });
    return ['Added an inspection note'];
  },
  quote(repair, { items, note, send }) {
    if (!canQuote(repair)) throw refuse('The quotation can no longer be changed.');
    const fields = {};
    const lines = (items || []).map((item, index) => {
      const amount = parseAmount(String(item.amount ?? ''));
      if (text(item.description).length < 3) fields[`quote-${index}-description`] = 'Describe this line.';
      if (!(amount > 0)) fields[`quote-${index}-amount`] = 'Enter an amount above zero.';
      return { description: text(item.description), amount };
    });
    if (!lines.length) fields['quote-add'] = 'Add at least one line.';
    if (Object.keys(fields).length) throw invalid(fields);
    if (send && !repair.notes.length) throw invalid({}, 'Add an inspection note before sending the quotation.');
    repair.quote = { status: send ? 'sent' : 'draft', items: lines, note: text(note), sentAt: send ? now() : null };
    repair.approval = send ? 'waiting' : 'draft';
    if (send) {
      if (repair.status === 'device-inspection') step(repair, 'quotation-pending');
      step(repair, 'customer-approval', 'Quotation ready for the customer');
    }
    return [send ? 'Sent the quotation to the customer' : 'Saved the quotation'];
  },
  reply(repair, { approved, channel }) {
    if (repair.status !== 'customer-approval' || repair.approval !== 'waiting') throw refuse('This repair is not waiting for a reply.');
    if (!text(channel)) throw invalid({ channel: 'Say how the customer replied.' });
    repair.approval = approved ? 'approved' : 'declined';
    repair.reply = { at: now(), channel: text(channel), by: session().user.name };
    return [`Recorded that the customer ${approved ? 'approved' : 'declined'} the quotation`, `Reply by ${text(channel).toLowerCase()}`];
  },
  advance(repair, { summary, note }) {
    const next = nextRepairStep(repair);
    if (!next) throw refuse('This repair has no next step.');
    if (next.blocked) throw refuse(next.blocked);
    if (needsWorkSummary(repair, next.stage)) {
      if (text(summary).length < 10) throw invalid({ summary: 'Describe the work done in at least 10 characters.' });
      repair.completion = { summary: text(summary), at: now(), by: technicianName(repair.technicianId) || session().user.name };
    }
    step(repair, next.stage, repair.approval === 'declined' && next.stage === 'ready-for-collection' ? 'Quotation declined: returned without repair' : note);
    return [`Stage changed to ${next.label}`];
  },
  cancel(repair, { reason }) {
    if (!canCancelRepair(repair)) throw refuse('This repair can no longer be cancelled.');
    if (text(reason).length < 5) throw invalid({ reason: 'Explain the reason in a few words.' });
    step(repair, 'cancelled', reason);
    return ['Cancelled the repair', text(reason)];
  },
};

export const mockAdminOperations = {
  async listOrders(query = {}, signal) {
    await pause(signal);
    need('orders.view');
    const all = recentOrders(daysOf(query.days)).reverse().map(orderRow);
    const found = all.filter(row => (!query.status || row.status === query.status) && (!query.payment || row.paymentStatus === query.payment) && (!query.fulfilment || row.fulfilment === query.fulfilment) && matches(query.q, row.reference, row.customer));
    return paginate(sortRows(found, [{ key: 'createdAt' }, { key: 'total' }, { key: 'status', sortValue: row => row.statusLabel }], sortOf(query.sort)), query.page, 15);
  },
  async getOrder(reference, signal) {
    await pause(signal);
    need('orders.view');
    const order = findOrder(reference);
    if (!order) throw notFound('order');
    return orderView(order);
  },
  async orderAction(reference, action, { version, ...body } = {}) {
    await pause();
    if (!(action in orderActions)) throw notFound('action');
    need('orders.view');
    const order = editOrder(reference, version);
    const [summary, reason] = orderActions[action](order, body);
    order.version += 1;
    db.orders.set(reference, order);
    audit(`order.${action}`, 'order', reference, summary, reason);
    return orderView(order);
  },

  async listCustomers(query = {}, signal) {
    await pause(signal);
    need('customers.view');
    const found = customerRows().filter(row => (!query.status || row.status === query.status) && matches(query.q, row.name, row.email, row.phone, row.phone.replace(/\s/g, ''), row.id));
    return paginate(sortRows(found, [{ key: 'name' }, { key: 'orders' }, { key: 'spent' }, { key: 'lastOrderAt' }], sortOf(query.sort || 'lastOrderAt:desc')), query.page, 15);
  },
  async getCustomer(id, signal) {
    await pause(signal);
    need('customers.view');
    const customer = customerRows().find(row => row.id === id);
    if (!customer) throw notFound('customer');
    const visible = permission => can(session(), permission);
    return {
      ...copy(customer), isSample: true,
      orderHistory: visible('orders.view') ? recentOrders(HISTORY_DAYS).filter(order => order.customerId === id).reverse().map(orderRow) : null,
      repairHistory: visible('repairs.view') ? recentRepairs(HISTORY_DAYS).filter(repair => repair.customerId === id).reverse().map(repairRow) : null,
    };
  },
  async setCustomerStatus(id, status, { reason, version } = {}) {
    await pause();
    need('customers.manage');
    const customer = findCustomer(id);
    if (!customer) throw notFound('customer');
    checkVersion(customer, version);
    if (!['active', 'suspended'].includes(status)) throw invalid({ status: 'Choose a status.' });
    if (text(reason).length < 5) throw invalid({ reason: 'Explain the reason in a few words.' });
    db.customers.set(id, { ...customer, status, statusReason: status === 'suspended' ? text(reason) : null, version: customer.version + 1 });
    audit(`customer.${status}`, 'customer', id, status === 'suspended' ? 'Suspended the account' : 'Made the account active again', text(reason));
  },

  async listRepairs(query = {}, signal) {
    await pause(signal);
    need('repairs.view');
    const found = recentRepairs(daysOf(query.days || 90)).reverse().map(repairRow).filter(row => (!query.status || (query.status === 'open' ? isRepairOpen(row.status) : row.status === query.status))
      && (!query.technician || (query.technician === 'none' ? !row.technician : row.technician === technicianName(query.technician))) && matches(query.q, row.reference, row.customer, row.device, row.topic));
    return { ...paginate(sortRows(found, [{ key: 'createdAt' }, { key: 'status', sortValue: row => row.statusLabel }], sortOf(query.sort)), query.page, 15), technicians: copy(technicians) };
  },
  async getRepair(reference, signal) {
    await pause(signal);
    need('repairs.view');
    const repair = findRepair(reference);
    if (!repair) throw notFound('repair request');
    return repairView(repair);
  },
  async repairAction(reference, action, { version, ...body } = {}) {
    await pause();
    if (!(action in repairActions)) throw notFound('action');
    need('repairs.manage');
    const repair = editRepair(reference, version);
    const [summary, reason] = repairActions[action](repair, body);
    repair.version += 1;
    db.repairs.set(reference, repair);
    audit(`repair.${action}`, 'repair', reference, summary, reason);
    return repairView(repair);
  },

  async listAudit({ type, id }, signal) {
    await pause(signal, 60);
    need('audit.view');
    return copy(db.audit.filter(entry => entry.target.type === type && entry.target.id === id));
  },
};
