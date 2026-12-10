import { ORDER_STATUS_LABELS } from '../../../config/account.js';
import { PAYMENT_STATUSES } from '../../../config/adminOperations.js';
import { listOrders } from '../../../services/adminService.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import AdminPage from '../../components/AdminPage.jsx';
import { orderTone, paymentTone, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { FilterSelect, ListSearch, ListState } from '../../components/ListControls.jsx';
import { fulfilmentLabel, money, number, PERIODS } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import useListQuery from '../../hooks/useListQuery.js';

export const ORDER_COLUMNS = [
  { key: 'reference', header: 'Order', primary: true, render: row => <a className="ad-link" href={adminHref('orders', row.reference)}>{row.reference}</a> },
  { key: 'createdAt', header: 'Placed', sortable: true, render: row => formatShortDateTime(row.createdAt) },
  { key: 'customer', header: 'Customer' },
  { key: 'itemCount', header: 'Items', align: 'end', wide: true, render: row => number(row.itemCount) },
  { key: 'total', header: 'Total', align: 'end', sortable: true, render: row => money(row.total) },
  { key: 'paymentStatus', header: 'Payment', render: row => <Status tone={paymentTone(row.paymentStatus)}>{row.paymentLabel}</Status> },
  { key: 'status', header: 'Fulfilment', sortable: true, sortValue: row => row.statusLabel, render: row => <><Status tone={orderTone(row.status)}>{row.statusLabel}</Status><span className="ad-muted ad-block">{fulfilmentLabel(row.fulfilment)}</span></> },
];

export default function OrdersPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listOrders(query, signal), [key]);
  return (
    <AdminPage title="Orders" description="Newest first. Open an order to change it.">
      <FilterBar label="Order filters">
        <ListSearch label="Search orders" placeholder="Order number or customer" value={query.q} onChange={q => update({ q })} />
        <FilterSelect label="Period" value={query.days || '30'} onChange={days => update({ days: days === '30' ? '' : days })} options={PERIODS} />
        <FilterSelect label="Fulfilment status" all="All fulfilment statuses" value={query.status} onChange={status => update({ status })} options={Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }))} />
        <FilterSelect label="Payment status" all="All payment statuses" value={query.payment} onChange={payment => update({ payment })} options={PAYMENT_STATUSES} />
        <FilterSelect label="Delivery or pickup" all="Delivery and pickup" value={query.fulfilment} onChange={fulfilment => update({ fulfilment })} options={['delivery', 'pickup'].map(value => ({ value, label: fulfilmentLabel(value) }))} />
      </FilterBar>
      <ListState data={data} error={error} loading={loading} reload={reload} noun="order">
        {data && <DataTable caption="Orders" rowKey="reference" rows={data.items} columns={ORDER_COLUMNS} remote={{ ...data, sort: query.sort || 'createdAt:desc', onChange: update }} emptyText="No orders match. Choose a longer period or clear a filter." />}
      </ListState>
    </AdminPage>
  );
}
