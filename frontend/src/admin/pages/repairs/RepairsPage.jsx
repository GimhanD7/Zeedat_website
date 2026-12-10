import { REPAIR_STAGES } from '../../../config/care.js';
import { APPROVAL_LABELS } from '../../../config/adminOperations.js';
import { listRepairs } from '../../../services/adminService.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import AdminPage from '../../components/AdminPage.jsx';
import { repairTone, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { FilterSelect, ListSearch, ListState } from '../../components/ListControls.jsx';
import { PERIODS } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import useListQuery from '../../hooks/useListQuery.js';

const STAGE_OPTIONS = [{ value: 'open', label: 'All open requests' }, ...REPAIR_STAGES.map(stage => ({ value: stage.id, label: stage.label })), { value: 'cancelled', label: 'Cancelled' }];
const COLUMNS = [
  { key: 'reference', header: 'Request', primary: true, render: row => <a className="ad-link" href={adminHref('repairs', row.reference)}>{row.reference}</a> },
  { key: 'createdAt', header: 'Received', sortable: true, render: row => formatShortDateTime(row.createdAt) },
  { key: 'customer', header: 'Customer' },
  { key: 'device', header: 'Device', render: row => <>{row.device}<span className="ad-muted ad-block">{row.topic}</span></> },
  { key: 'technician', header: 'Technician', render: row => row.technician || <span className="ad-muted">Not assigned</span> },
  { key: 'approval', header: 'Quotation', render: row => APPROVAL_LABELS[row.approval] },
  { key: 'status', header: 'Stage', sortable: true, render: row => <Status tone={repairTone(row.status)}>{row.statusLabel}</Status> },
];

export default function RepairsPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listRepairs(query, signal), [key]);
  return (
    <AdminPage title="Repairs" description="Newest first. Open a request to inspect, quote and update it.">
      <FilterBar label="Repair filters">
        <ListSearch label="Search repairs" placeholder="Request, customer or device" value={query.q} onChange={q => update({ q })} />
        <FilterSelect label="Period" value={query.days || '90'} onChange={days => update({ days: days === '90' ? '' : days })} options={PERIODS} />
        <FilterSelect label="Stage" all="All stages" value={query.status} onChange={status => update({ status })} options={STAGE_OPTIONS} />
        <FilterSelect label="Technician" all="All technicians" value={query.technician} onChange={technician => update({ technician })} options={[{ value: 'none', label: 'Not assigned' }, ...(data?.technicians || []).map(item => ({ value: item.id, label: item.name }))]} />
      </FilterBar>
      <ListState data={data} error={error} loading={loading} reload={reload} noun="request">
        {data && <DataTable caption="Repair requests" rowKey="reference" rows={data.items} columns={COLUMNS} remote={{ ...data, sort: query.sort || 'createdAt:desc', onChange: update }} emptyText="No requests match. Choose a longer period or clear a filter." />}
      </ListState>
    </AdminPage>
  );
}
