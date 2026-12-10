import { useState } from 'react';
import { useParams } from 'react-router';
import { Button, TextArea, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { getCustomer, setCustomerStatus } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import { Facts, Figures, repairTone, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import Panel from '../../components/Panel.jsx';
import RecordState from '../../components/RecordState.jsx';
import { money } from '../../format.js';
import useRecord from '../../hooks/useRecord.js';
import { ORDER_COLUMNS } from '../orders/OrdersPage.jsx';

const monthAndYear = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'Asia/Colombo' });
const BACK = { href: adminHref('customers'), label: 'Customers' };
const ORDER_HISTORY = ORDER_COLUMNS.filter(column => column.key !== 'customer');
const REPAIR_HISTORY = [
  { key: 'reference', header: 'Request', primary: true, render: row => <a className="ad-link" href={adminHref('repairs', row.reference)}>{row.reference}</a> },
  { key: 'createdAt', header: 'Received', sortable: true, render: row => formatShortDateTime(row.createdAt) },
  { key: 'device', header: 'Device' },
  { key: 'topic', header: 'Problem' },
  { key: 'status', header: 'Stage', render: row => <Status tone={repairTone(row.status)}>{row.statusLabel}</Status> },
];

function StatusDialog({ customer, onClose, onDone }) {
  const [reason, setReason] = useState('');
  const suspend = customer.status === 'active';
  return (
    <ActionDialog open onClose={onClose} danger={suspend} title={suspend ? `Suspend ${customer.name}?` : `Make ${customer.name} active again?`} confirmLabel={suspend ? 'Suspend account' : 'Make active'}
      onConfirm={async () => {
        await setCustomerStatus(customer.id, suspend ? 'suspended' : 'active', { reason, version: customer.version });
        toast.success(suspend ? 'Account suspended' : 'Account is active again', { message: customer.name });
        onDone();
      }}>
      {({ errors }) => (
        <>
          <p>{suspend ? 'They can no longer sign in or place orders. Open orders and repairs continue, and no data is deleted.' : 'They can sign in and place orders again.'}</p>
          <TextArea id="customer-reason" label="Reason" rows={2} maxLength={300} value={reason} error={errors.reason} hint="Staff see this in the audit log." onChange={event => setReason(event.target.value)} />
        </>
      )}
    </ActionDialog>
  );
}

export default function CustomerPage() {
  const { customerId } = useParams();
  const manage = can(useAdminStore(state => state.session), 'customers.manage');
  const { record: customer, error, reload, dialog, open, close } = useRecord(signal => getCustomer(customerId, signal), [customerId]);
  if (error || !customer) return <RecordState error={error} reload={reload} back={BACK} noun="customer" />;
  const active = customer.status === 'active';
  return (
    <AdminPage title={customer.name} back={BACK} description={`Customer since ${monthAndYear.format(new Date(customer.joinedAt))}`}
      actions={manage && <Button size="sm" variant="outline" onClick={() => open('status')}>{active ? 'Suspend account' : 'Make account active'}</Button>}>
      <div className="ad-columns">
        <div className="ad-columns__main">
          {customer.orderHistory && <Panel title="Orders" description="Last 12 months"><DataTable caption="Order history" rowKey="reference" rows={customer.orderHistory} columns={ORDER_HISTORY} pageSize={8} emptyText="No orders in the last 12 months." /></Panel>}
          {customer.repairHistory && <Panel title="Repairs" description="Last 12 months"><DataTable caption="Repair history" rowKey="reference" rows={customer.repairHistory} columns={REPAIR_HISTORY} pageSize={8} emptyText="No repairs in the last 12 months." /></Panel>}
        </div>
        <div className="ad-columns__side">
          <Panel title="Profile">
            <Figures items={[['Orders', customer.orders], ['Spent', money(customer.spent)], ['Repairs', customer.repairs]]} />
            <Facts items={[
              ['Account', <Status tone={active ? 'done' : 'stopped'}>{active ? 'Active' : 'Suspended'}</Status>],
              !active && ['Reason', customer.statusReason],
              ['Email', customer.email], ['Phone', customer.phone], ['District', customer.district],
            ]} />
          </Panel>
          <AuditTrail type="customer" id={customer.id} version={customer.version} />
        </div>
      </div>
      {dialog && <StatusDialog customer={customer} onClose={close} onDone={reload} />}
    </AdminPage>
  );
}
