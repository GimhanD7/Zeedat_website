import { useState } from 'react';
import { Button, Checkbox, Select, TextArea, TextField, toast } from '../../components/ui/index.js';
import { can } from '../../config/admin.js';
import { ADJUSTMENT_MODES, ADJUSTMENT_REASONS, STOCK_STATES, TRANSFER_MODE } from '../../config/adminProducts.js';
import { adjustStock, listMovements, listStock, setBranchInventory } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { parseAmount } from '../../utils/adminProduct.js';
import { formatShortDateTime } from '../../utils/dates.js';
import { adminHref } from '../../utils/routes.js';
import ActionDialog from '../components/ActionDialog.jsx';
import AdminPage from '../components/AdminPage.jsx';
import { Facts, Figures, Status, stockTone } from '../components/Bits.jsx';
import DataTable from '../components/DataTable.jsx';
import FilterBar from '../components/FilterBar.jsx';
import { FilterSelect, ListSearch, ListState } from '../components/ListControls.jsx';
import SubNav from '../components/SubNav.jsx';
import { number } from '../format.js';
import useAdminData from '../hooks/useAdminData.js';
import useListQuery from '../hooks/useListQuery.js';

const InventoryNav = () => <SubNav label="Inventory pages" items={[{ to: '/admin/inventory', label: 'Stock', end: true }, { to: '/admin/inventory/history', label: 'Stock history' }]} />;
const itemName = row => (row.option ? `${row.name}, ${row.option}` : row.name);

/** Add, remove, count or transfer stock for one SKU, always with a reason. */
function AdjustDialog({ row, branches, branchInventory, onClose, onDone }) {
  const [form, setForm] = useState({ mode: 'add', quantity: '', branchId: branches[0].id, toBranchId: '', reason: '', note: '' });
  const set = changes => setForm(current => ({ ...current, ...changes }));
  const available = branchInventory ? row.stock[form.branchId] || 0 : row.quantity;
  const amount = parseAmount(form.quantity);
  const change = !Number.isInteger(amount) ? null : { add: amount, remove: -amount, set: amount - available, transfer: 0 }[form.mode];
  const branchOptions = branches.map(branch => ({ value: branch.id, label: `${branch.label} (${row.stock[branch.id] || 0} in stock)` }));
  return (
    <ActionDialog open size="md" onClose={onClose} title="Adjust stock" confirmLabel={form.mode === 'transfer' ? 'Move stock' : 'Save adjustment'} cancelLabel="Cancel"
      onConfirm={async () => { const result = await adjustStock(row.id, form); toast.success('Stock updated', { message: `${row.sku}: ${result.quantity} in stock.` }); onDone(); }}>
      {({ errors }) => (
        <>
          <Facts items={[['Item', itemName(row)], ['SKU', row.sku], ['In stock now', number(row.quantity)]]} />
          <Select id="adjust-mode" label="What happened?" value={form.mode} onChange={event => set({ mode: event.target.value, reason: event.target.value === 'transfer' ? 'transfer' : event.target.value === 'set' ? 'count' : '' })} options={[...ADJUSTMENT_MODES, ...(branchInventory ? [TRANSFER_MODE] : [])]} />
          {branchInventory && (
            <div className="ad-form__row">
              <Select id="adjust-branch" label={form.mode === 'transfer' ? 'From' : 'Branch'} value={form.branchId} onChange={event => set({ branchId: event.target.value })} options={branchOptions} />
              {form.mode === 'transfer' && <Select id="adjust-to" label="To" value={form.toBranchId} error={errors.toBranchId} onChange={event => set({ toBranchId: event.target.value })} options={[{ value: '', label: 'Choose a branch' }, ...branchOptions.filter(option => option.value !== form.branchId)]} />}
            </div>
          )}
          <div className="ad-form__row">
            <TextField id="adjust-quantity" label={form.mode === 'set' ? 'Counted number' : 'Quantity'} inputMode="numeric" autoComplete="off" value={form.quantity} error={errors.quantity} onChange={event => set({ quantity: event.target.value })} />
            <Select id="adjust-reason" label="Reason" value={form.reason} error={errors.reason} onChange={event => set({ reason: event.target.value })} options={[{ value: '', label: 'Choose a reason' }, ...ADJUSTMENT_REASONS.filter(item => item.modes.includes(form.mode))]} />
          </div>
          <TextArea id="adjust-note" label="Note" optional={form.reason !== 'correction'} rows={2} maxLength={300} value={form.note} error={errors.note} onChange={event => set({ note: event.target.value })} />
          <p className="ad-result" role="status">{change === null ? 'Enter a quantity to see the new total.' : form.mode === 'transfer' ? 'The total stays the same.' : <>New total: <strong>{number(Math.max(0, row.quantity + change))}</strong></>}</p>
        </>
      )}
    </ActionDialog>
  );
}

export default function InventoryPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listStock(query, signal), [key]);
  const session = useAdminStore(state => state.session);
  const adjust = can(session, 'inventory.adjust');
  const products = can(session, 'products.view');
  const [editing, setEditing] = useState(null);
  const [switching, setSwitching] = useState(false);

  const columns = [
    { key: 'name', header: 'Item', primary: true, sortable: true, render: row => <>{products ? <a className="ad-link" href={adminHref('products', row.productId)}>{row.name}</a> : <strong>{row.name}</strong>}{row.option && <span className="ad-muted ad-block">{row.option}</span>}</> },
    { key: 'sku', header: 'SKU', sortable: true },
    { key: 'state', header: 'Stock level', render: row => <Status tone={stockTone(row.state)}>{STOCK_STATES.find(item => item.value === row.state).label}</Status> },
    ...(data?.branchInventory ? data.branches.map(branch => ({ key: branch.id, header: branch.label, align: 'end', render: row => number(row.stock[branch.id] || 0) })) : []),
    { key: 'quantity', header: data?.branchInventory ? 'Total' : 'In stock', align: 'end', sortable: true, render: row => number(row.quantity) },
    { key: 'reorderLevel', header: 'Low at', align: 'end' },
    ...(adjust ? [{ key: 'actions', header: 'Actions', render: row => <Button size="sm" variant="outline" onClick={() => setEditing(row)}>Adjust<span className="zd-visually-hidden"> {itemName(row)}</span></Button> }] : []),
  ];

  return (
    <AdminPage title="Inventory" description="Stock for every published SKU. Lowest first.">
      <InventoryNav />
      {data && (
        <div className="ad-alert">
          <Figures items={[['Out of stock', data.counts.out], ['Running low', data.counts.low], ['In stock', data.counts.in]]} />
          {(data.counts.out > 0 || data.counts.low > 0) && <p>Items at or below their low-stock level need attention. Set the level on the product.</p>}
        </div>
      )}
      <FilterBar label="Stock filters" actions={adjust && data && <Checkbox label="Track stock by branch" checked={data.branchInventory} onChange={() => setSwitching(true)} />}>
        <ListSearch label="Search stock" placeholder="Product or SKU" value={query.q} onChange={q => update({ q })} />
        <FilterSelect label="Stock level" all="All stock levels" value={query.state} onChange={state => update({ state })} options={STOCK_STATES} />
        <FilterSelect label="Category" all="All categories" value={query.category} onChange={category => update({ category })} options={data?.categories || []} />
      </FilterBar>
      <ListState data={data} error={error} loading={loading} reload={reload} noun="SKU">
        {data && <DataTable caption="Stock" rows={data.items} columns={columns} remote={{ ...data, sort: query.sort || 'quantity:asc', onChange: update }} emptyText="No items match. Clear a filter or change the search." />}
      </ListState>
      {editing && <AdjustDialog key={editing.id} row={editing} branches={data.branches} branchInventory={data.branchInventory} onClose={() => setEditing(null)} onDone={reload} />}
      <ActionDialog open={switching} onClose={() => setSwitching(false)} title={data?.branchInventory ? 'Stop tracking by branch?' : 'Track stock by branch?'} confirmLabel={data?.branchInventory ? 'Stop tracking' : 'Start tracking'}
        onConfirm={async () => { await setBranchInventory(!data.branchInventory); reload(); }}>
        <p>{data?.branchInventory ? 'You will see one total for each SKU. The split between branches is kept.' : 'Each SKU shows its stock at every branch, and you can move stock between them.'}</p>
      </ActionDialog>
    </AdminPage>
  );
}

const MOVEMENT_COLUMNS = [
  { key: 'at', header: 'When', primary: true, render: row => formatShortDateTime(row.at) },
  { key: 'name', header: 'Item', render: row => <>{itemName(row)}<span className="ad-muted ad-block">{row.sku}</span></> },
  { key: 'change', header: 'Change', align: 'end', render: row => (row.change > 0 ? `+${number(row.change)}` : number(row.change)) },
  { key: 'after', header: 'Stock after', align: 'end', render: row => number(row.after) },
  { key: 'reasonLabel', header: 'Reason', render: row => <>{row.reasonLabel}{row.branch && <span className="ad-muted ad-block">{row.branch}</span>}{row.note && <span className="ad-muted ad-block">{row.note}</span>}</> },
  { key: 'by', header: 'By' },
];

export function StockHistoryPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listMovements(query, signal), [key]);
  return (
    <AdminPage title="Stock history" description="Every adjustment, newest first. Entries can’t be edited: correct a mistake with another adjustment.">
      <InventoryNav />
      <ListState data={data} error={error} loading={loading} reload={reload} noun="adjustment">
        {data && <DataTable caption="Stock adjustments" rows={data.items} columns={MOVEMENT_COLUMNS} remote={{ ...data, sort: '', onChange: update }} emptyText="No adjustments yet. They appear here when someone changes stock." />}
      </ListState>
    </AdminPage>
  );
}
