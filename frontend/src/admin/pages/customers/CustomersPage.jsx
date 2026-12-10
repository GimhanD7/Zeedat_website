import { CUSTOMER_STATUSES } from '../../../config/adminOperations.js';
import { listCustomers } from '../../../services/adminService.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import AdminPage from '../../components/AdminPage.jsx';
import { Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { FilterSelect, ListSearch, ListState } from '../../components/ListControls.jsx';
import { money, number } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import useListQuery from '../../hooks/useListQuery.js';

const COLUMNS = [
  { key: 'name', header: 'Customer', primary: true, sortable: true, render: row => <><a className="ad-link" href={adminHref('customers', row.id)}>{row.name}</a><span className="ad-muted ad-block">{row.email}</span></> },
  { key: 'phone', header: 'Phone' },
  { key: 'orders', header: 'Orders', align: 'end', sortable: true, render: row => number(row.orders) },
  { key: 'spent', header: 'Spent', align: 'end', sortable: true, render: row => money(row.spent) },
  { key: 'lastOrderAt', header: 'Last order', sortable: true, render: row => formatShortDateTime(row.lastOrderAt) || 'None' },
  { key: 'status', header: 'Account', render: row => <Status tone={row.status === 'active' ? 'done' : 'stopped'}>{row.status === 'active' ? 'Active' : 'Suspended'}</Status> },
];

export default function CustomersPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listCustomers(query, signal), [key]);
  return (
    <AdminPage title="Customers" description="Orders cover the last 12 months. Spending leaves out cancelled orders.">
      <FilterBar label="Customer filters">
        <ListSearch label="Search customers" placeholder="Name, email or phone" value={query.q} onChange={q => update({ q })} />
        <FilterSelect label="Account status" all="All accounts" value={query.status} onChange={status => update({ status })} options={CUSTOMER_STATUSES} />
      </FilterBar>
      <ListState data={data} error={error} loading={loading} reload={reload} noun="customer">
        {data && <DataTable caption="Customers" rows={data.items} columns={COLUMNS} remote={{ ...data, sort: query.sort || 'lastOrderAt:desc', onChange: update }} emptyText="No customers match. Check the spelling or clear the filter." />}
      </ListState>
    </AdminPage>
  );
}
