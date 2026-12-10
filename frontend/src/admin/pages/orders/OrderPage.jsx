import { useState } from 'react';
import { useParams } from 'react-router';
import { Printer } from 'lucide-react';
import { Button, Checkbox, Select, TextArea, TextField } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { ORDER_STATUS_LABELS } from '../../../config/account.js';
import { CANCEL_REASONS, canCancelOrder, canRecordPayment, canRequestRefund, nextOrderStatus, REFUND_REASONS } from '../../../config/adminOperations.js';
import { getOrder, orderAction } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import { Facts, orderTone, paymentTone, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import Panel from '../../components/Panel.jsx';
import RecordState from '../../components/RecordState.jsx';
import Timeline from '../../components/Timeline.jsx';
import { addressLines, fulfilmentLabel, money, orderTotals } from '../../format.js';
import useRecord from '../../hooks/useRecord.js';
import OrderPrint from './OrderPrint.jsx';

const BACK = { href: adminHref('orders'), label: 'Orders' };
const LINE_COLUMNS = [
  { key: 'name', header: 'Product', primary: true, render: line => <>{line.name}{(line.option || line.sku) && <span className="ad-block ad-muted">{[line.option, line.sku].filter(Boolean).join(' · ')}</span>}</> },
  { key: 'unitPrice', header: 'Unit price', align: 'end', render: line => money(line.unitPrice) },
  { key: 'quantity', header: 'Quantity', align: 'end' },
  { key: 'total', header: 'Total', align: 'end', render: line => money(line.unitPrice * line.quantity) },
];

/** Holds the fields of one action. Mounted fresh each time the dialog opens. */
function OrderDialog({ order, action, next: upcoming, onClose, run }) {
  const [next] = useState(upcoming); // the record moves on before the dialog has closed
  const [form, setForm] = useState({ reason: '', note: '', reference: '', amount: action === 'refund' ? String(order.total) : '', restock: true });
  const field = name => ({ id: `order-${name}`, value: form[name], onChange: event => setForm(current => ({ ...current, [name]: event.target.value })) });
  const reasons = list => [{ value: '', label: 'Choose a reason' }, ...list];
  const common = { open: true, onClose };
  switch (action) {
    case 'advance': return (
      <ActionDialog {...common} title={`Mark as “${next.label}”?`} confirmLabel="Change status" onConfirm={() => run('advance', { note: form.note }, `Order is now “${next.label}”`)}>
        <p>The customer sees this status in their account. It can’t be moved back.</p>
        <TextArea label="Note for the history" optional rows={2} maxLength={300} {...field('note')} />
      </ActionDialog>
    );
    case 'payment': return (
      <ActionDialog {...common} title="Record a payment?" confirmLabel="Record payment" onConfirm={() => run('payment', { reference: form.reference }, 'Payment recorded')}>
        {({ errors }) => (
          <>
            <p>Record {money(order.total)} only after you have checked that the money arrived. Never write card numbers here.</p>
            <TextField label="Payment or receipt reference" maxLength={60} autoComplete="off" error={errors.reference} {...field('reference')} />
          </>
        )}
      </ActionDialog>
    );
    case 'cancel': return (
      <ActionDialog {...common} danger title={`Cancel order ${order.reference}?`} confirmLabel="Cancel order" cancelLabel="Keep order"
        onConfirm={() => run('cancel', { reason: form.reason, note: form.note, restock: form.restock }, 'Order cancelled')}>
        {({ errors }) => (
          <>
            <p>This can’t be undone.{order.paymentStatus === 'paid' ? ' The order is paid: request the refund separately afterwards.' : ''}</p>
            <Select label="Reason" options={reasons(CANCEL_REASONS)} error={errors.reason} {...field('reason')} />
            <TextArea label="Note" optional={form.reason !== 'other'} rows={2} maxLength={300} error={errors.note} {...field('note')} />
            <Checkbox label="Return the items to stock" checked={form.restock} onChange={event => setForm({ ...form, restock: event.target.checked })} />
          </>
        )}
      </ActionDialog>
    );
    case 'refund': return (
      <ActionDialog {...common} title="Request a refund?" confirmLabel="Request refund" onConfirm={() => run('refund', { amount: form.amount, reason: form.reason, note: form.note }, 'Refund requested')}>
        {({ errors }) => (
          <>
            <p>This only records the request. No money moves until refunds are connected to the payment provider.</p>
            <TextField label="Amount (LKR)" inputMode="decimal" autoComplete="off" error={errors.amount} hint={`Up to ${money(order.total)}`} {...field('amount')} />
            <Select label="Reason" options={reasons(REFUND_REASONS)} error={errors.reason} {...field('reason')} />
            <TextArea label="Note" optional={form.reason !== 'other'} rows={2} maxLength={300} error={errors.note} {...field('note')} />
          </>
        )}
      </ActionDialog>
    );
    default: return (
      <ActionDialog {...common} title="Withdraw the refund request?" confirmLabel="Withdraw request" onConfirm={() => run('withdraw-refund', {}, 'Refund request withdrawn')}>
        <p>The order goes back to “Paid”. The request stays in the audit log.</p>
      </ActionDialog>
    );
  }
}

export default function OrderPage() {
  const { reference } = useParams();
  const session = useAdminStore(state => state.session);
  const { record: order, error, reload, act, dialog, open, close } = useRecord(signal => getOrder(reference, signal), [reference]);
  if (error || !order) return <RecordState error={error} reload={reload} back={BACK} noun="order" />;

  const manage = can(session, 'orders.manage');
  const refunds = can(session, 'orders.refund');
  const next = nextOrderStatus(order);
  const { contact } = order;
  const run = (action, body, message) => act(version => orderAction(reference, action, { ...body, version }), message);

  return (
    <AdminPage title={order.reference} back={BACK} description={`Placed ${formatShortDateTime(order.createdAt)}`}
      actions={(
        <>
          <Button size="sm" variant="outline" iconStart={<Printer size={16} aria-hidden="true" />} onClick={() => window.print()}>Print summary</Button>
          {manage && next && <Button size="sm" onClick={() => open('advance')}>Mark as {next.label.toLowerCase()}</Button>}
        </>
      )}>
      <div className="ad-columns">
        <div className="ad-columns__main">
          <Panel title="Items">
            <DataTable caption="Order items" rowKey={order.lines[0]?.id ? 'id' : 'productId'} rows={order.lines} columns={LINE_COLUMNS} stack="sm" />
            <dl className="ad-totals">
              {orderTotals(order).map(({ label, value, total }) => <div key={label} className={total ? 'is-total' : undefined}><dt>{label}</dt><dd>{value}</dd></div>)}
            </dl>
          </Panel>
          <Panel title="Status history" description="The customer sees these steps in their account."><Timeline entries={order.history} labelOf={status => ORDER_STATUS_LABELS[status]} /></Panel>
        </div>
        <div className="ad-columns__side">
          <Panel title="Fulfilment">
            <Facts items={[
              ['Status', <Status tone={orderTone(order.status)}>{order.statusLabel}</Status>],
              ['Method', fulfilmentLabel(order.fulfilment)],
              order.address ? ['Deliver to', <address className="ad-address">{[order.address.recipient || contact.name, ...addressLines(order.address)].map(line => <span key={line}>{line}</span>)}</address>] : ['Collect from', 'Store to be confirmed'],
              order.deliveryNotes && ['Delivery notes', order.deliveryNotes],
            ]} />
            {manage && canCancelOrder(order) && <div className="ad-inline"><Button variant="outline" size="sm" onClick={() => open('cancel')}>Cancel order</Button></div>}
          </Panel>
          <Panel title="Payment">
            <Facts items={[
              ['Status', <Status tone={paymentTone(order.paymentStatus)}>{order.paymentLabel}</Status>],
              ['Method', order.paymentMethodLabel],
              order.paymentReference && ['Reference', order.paymentReference],
              order.refund && ['Refund asked for', `${money(order.refund.amount)} by ${order.refund.by}, ${formatShortDateTime(order.refund.requestedAt)}`],
              order.refund && ['Refund reason', [order.refund.reasonLabel, order.refund.note].filter(Boolean).join('. ')],
            ]} />
            <div className="ad-inline">
              {manage && canRecordPayment(order) && <Button variant="outline" size="sm" onClick={() => open('payment')}>Record payment</Button>}
              {refunds && canRequestRefund(order) && <Button variant="outline" size="sm" onClick={() => open('refund')}>Request refund</Button>}
              {refunds && order.paymentStatus === 'refund-requested' && <Button variant="outline" size="sm" onClick={() => open('withdraw-refund')}>Withdraw refund request</Button>}
            </div>
          </Panel>
          <Panel title="Customer">
            <Facts items={[
              ['Name', can(session, 'customers.view') ? <a className="ad-link" href={adminHref('customers', contact.id)}>{contact.name}</a> : contact.name],
              ['Email', contact.email], ['Phone', contact.phone],
              contact.status === 'suspended' && ['Account', <Status tone="stopped">Suspended</Status>],
            ]} />
          </Panel>
          <AuditTrail type="order" id={reference} version={order.version} />
        </div>
      </div>
      <OrderPrint order={order} />
      {dialog && <OrderDialog key={dialog} action={dialog} order={order} next={next} onClose={close} run={run} />}
    </AdminPage>
  );
}
