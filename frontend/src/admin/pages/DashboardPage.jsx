import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { PackageCheck, Receipt, RefreshCw, ShoppingBag, Wallet, Wrench } from 'lucide-react';
import { Button, Checkbox, ErrorState, Skeleton } from '../../components/ui/index.js';
import { getDashboard } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { formatCompact } from '../../utils/chartScale.js';
import { formatShortDateTime } from '../../utils/dates.js';
import { formatSpan, presetRange, readRange, writeRange } from '../../utils/dateRange.js';
import BarList from '../charts/BarList.jsx';
import TrendChart from '../charts/TrendChart.jsx';
import AdminPage from '../components/AdminPage.jsx';
import ChartCard from '../components/ChartCard.jsx';
import DataTable from '../components/DataTable.jsx';
import FilterBar, { DateRangeFilter } from '../components/FilterBar.jsx';
import StatCard from '../components/StatCard.jsx';
import useAdminData from '../hooks/useAdminData.js';
import { Figures, orderTone, Status } from '../components/Bits.jsx';
import { fulfilmentLabel, money, number } from '../format.js';

/** Opens the details panel for a record from a table or list. */
function RecordButton({ type, id, children }) {
  const openRecord = useAdminStore(state => state.openRecord);
  return <button type="button" className="ad-link" aria-haspopup="dialog" onClick={() => openRecord({ type, id })}>{children}</button>;
}

/**
 * Dashboard. The date range and comparison live in the URL query, so a view
 * can be bookmarked. Each block appears only when the service returned it:
 * the server leaves out what the role may not see.
 */
export default function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const range = useMemo(() => readRange(new URLSearchParams(query)), [query]);
  const compare = params.get('compare') !== 'off';
  const role = useAdminStore(state => state.session.role.id);
  const { data, loading, error, reload } = useAdminData(signal => getDashboard(range, signal), [range.from, range.to, role]);

  const setRange = next => setParams(writeRange(params, next));
  function setCompare(on) {
    const next = new URLSearchParams(params);
    if (on) next.delete('compare'); else next.set('compare', 'off');
    setParams(next, { replace: true });
  }
  const summary = `${formatSpan(range.from, range.to)}${compare ? `, compared with ${formatSpan(range.previous.from, range.previous.to)}` : ''}. Sri Lanka time.`;

  return (
    <AdminPage title="Dashboard" description="Store activity at a glance.">
      <FilterBar label="Dashboard filters" summary={summary}
        actions={<Button variant="outline" size="sm" iconStart={<RefreshCw size={15} aria-hidden="true" />} loading={loading && Boolean(data)} onClick={reload}>Refresh</Button>}>
        <DateRangeFilter value={range} onPreset={id => setRange(presetRange(id))} onCustom={({ from, to }) => setRange({ preset: 'custom', from, to })} />
        <Checkbox label="Compare with the period before" checked={compare} onChange={event => setCompare(event.target.checked)} />
      </FilterBar>
      {error ? (
        <ErrorState compact title="The dashboard could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>
      ) : !data ? <DashboardSkeleton /> : <DashboardBlocks data={data} compare={compare} busy={loading} />}
    </AdminPage>
  );
}

function DashboardSkeleton() {
  return (
    <div className="ad-grid" aria-busy="true">
      <p className="zd-visually-hidden" role="status">Loading the dashboard…</p>
      {Array.from({ length: 4 }, (_, index) => <div key={index} className="ad-span-3"><Skeleton height="7rem" /></div>)}
      <div className="ad-span-8"><Skeleton height="20rem" /></div>
      <div className="ad-span-4"><Skeleton height="20rem" /></div>
    </div>
  );
}

function DashboardBlocks({ data, compare, busy }) {
  const { sales, orders, products, inventory, repairs, activity, range } = data;
  const compareLabel = compare ? `vs ${range.days === 1 ? 'the day before' : `previous ${range.days} days`}` : undefined;
  const legend = [
    { label: formatSpan(range.from, range.to), tone: 'current' },
    ...(compare ? [{ label: formatSpan(range.previous.from, range.previous.to), tone: 'previous' }] : []),
  ];
  const revenueNote = data.isSample ? 'Sample revenue in LKR' : 'Revenue in LKR';
  const measure = ({ value, previous }) => ({ current: value, previous, compareLabel });

  return (
    <div className="ad-grid" data-busy={busy || undefined} aria-busy={busy || undefined}>
      <h2 className="zd-visually-hidden">Key figures</h2>
      <div className="ad-stats">
        {sales && <StatCard accent icon={<Wallet size={17} />} label="Revenue" value={money(sales.revenue.value)} note={`${data.isSample ? 'Sample prices. ' : ''}Excludes cancelled orders and delivery fees.`} {...measure(sales.revenue)} />}
        {orders && <StatCard icon={<ShoppingBag size={17} />} label="Orders" value={number(orders.total.value)} note="All orders placed, including cancelled ones." {...measure(orders.total)} />}
        {sales && <StatCard icon={<Receipt size={17} />} label="Average order" value={money(sales.average.value)} note="Revenue divided by orders that were not cancelled." {...measure(sales.average)} />}
        {!sales && products && <StatCard icon={<PackageCheck size={17} />} label="Units sold" value={number(products.units.value)} note="Items in orders that were not cancelled." {...measure(products.units)} />}
        {repairs && <StatCard icon={<Wrench size={17} />} label="New repair requests" value={number(repairs.received.value)} note="Requests received in this period." {...measure(repairs.received)} />}
      </div>

      {sales && (
        <ChartCard className="ad-span-8" title="Revenue overview" description={revenueNote} legend={legend}
          table={<TrendTable caption="Revenue over time" points={sales.trend} format={money} compare={compare} />}>
          <TrendChart label="Revenue over time" points={sales.trend} compare={compare} format={money} />
        </ChartCard>
      )}
      {sales && (
        <ChartCard className="ad-span-4" title="Sales by category" description={revenueNote}
          table={<DataTable caption="Sales by category" stack="never" rows={sales.byCategory} columns={CATEGORY_COLUMNS} />}>
          <BarList label="Revenue by category in LKR" items={sales.byCategory} format={formatCompact} />
        </ChartCard>
      )}

      {orders && (
        <ChartCard className="ad-span-8" title="Orders over time" description="Number of orders placed"
          table={<TrendTable caption="Orders over time" points={orders.trend} format={number} compare={compare} />}>
          <TrendChart kind="column" label="Orders over time" points={orders.trend} compare={false} integer
            format={value => `${number(value)} ${value === 1 ? 'order' : 'orders'}`} />
        </ChartCard>
      )}
      {orders && (
        <ChartCard className="ad-span-4" title="Orders by status" description="Where this period’s orders are now">
          <BarList label="Orders by status" items={orders.byStatus} format={number} />
        </ChartCard>
      )}

      {orders && (
        <ChartCard className="ad-span-8" title="Recent orders" description={`Latest ${orders.recent.length} in this period`}>
          <DataTable caption="Recent orders" rowKey="reference" rows={orders.recent} columns={ORDER_COLUMNS} pageSize={10} emptyText="No orders were placed in this period." />
        </ChartCard>
      )}
      <ChartCard className={orders ? 'ad-span-4' : 'ad-span-6'} title="Recent activity" description="Latest events, newest first">
        <Activity items={activity} />
      </ChartCard>

      {products && (
        <ChartCard className="ad-span-6" title="Product statistics" description="Best sellers in this period">
          <Figures items={[['Products listed', products.listed], ['In stock now', products.inStock], ['Units sold', products.units.value]]} />
          <DataTable caption="Best-selling products" stack="sm" rows={products.top} emptyText="No products were sold in this period."
            columns={sales ? PRODUCT_COLUMNS : PRODUCT_COLUMNS.slice(0, 2)} />
        </ChartCard>
      )}
      {inventory && (
        <ChartCard className="ad-span-6" title="Low-stock alerts" description="By SKU, now, whatever the date range">
          <Figures items={[['Out of stock', inventory.out], ['Running low', inventory.low]]} />
          <DataTable caption="Products that are low or out of stock" stack="sm" rows={inventory.items} columns={STOCK_COLUMNS} pageSize={5} />
        </ChartCard>
      )}
      {repairs && (
        <ChartCard className="ad-span-12" title="Repair statistics" description="Open requests now, whatever the date range">
          <div className="ad-repairs">
            <Figures items={[['Open requests', repairs.open], ['Waiting for customer approval', repairs.awaitingApproval], ['Ready for collection', repairs.ready]]} />
            <BarList label="Open repairs by stage" items={repairs.byStage} format={number} />
          </div>
        </ChartCard>
      )}
      <p className="ad-updated">Updated {formatShortDateTime(data.generatedAt)}</p>
    </div>
  );
}

const ORDER_COLUMNS = [
  { key: 'reference', header: 'Order', primary: true, render: row => <RecordButton type="order" id={row.reference}>{row.reference}</RecordButton> },
  { key: 'createdAt', header: 'Placed', sortable: true, render: row => formatShortDateTime(row.createdAt) },
  { key: 'customer', header: 'Customer' },
  { key: 'fulfilment', header: 'Fulfilment', render: row => fulfilmentLabel(row.fulfilment) },
  { key: 'status', header: 'Status', sortable: true, sortValue: row => row.statusLabel, render: row => <Status tone={orderTone(row.status)}>{row.statusLabel}</Status> },
  { key: 'total', header: 'Total', align: 'end', sortable: true, render: row => money(row.total) },
];
const CATEGORY_COLUMNS = [
  { key: 'label', header: 'Category', primary: true },
  { key: 'units', header: 'Units', align: 'end' },
  { key: 'value', header: 'Revenue', align: 'end', render: row => money(row.value) },
];
const PRODUCT_COLUMNS = [
  { key: 'name', header: 'Product', primary: true, render: row => <RecordButton type="product" id={row.id}>{row.name}</RecordButton> },
  { key: 'units', header: 'Units', align: 'end' },
  { key: 'revenue', header: 'Revenue', align: 'end', render: row => money(row.revenue) },
];
const STOCK_COLUMNS = [
  { key: 'name', header: 'Product', primary: true, render: row => <RecordButton type="product" id={row.productId}>{row.option ? `${row.name}, ${row.option}` : row.name}</RecordButton> },
  { key: 'state', header: 'Alert', render: row => <Status tone={row.quantity ? 'active' : 'stopped'}>{row.quantity ? 'Low' : 'Out of stock'}</Status> },
  { key: 'quantity', header: 'In stock', align: 'end' },
];

/** The table view of a trend chart: the same points as text. */
function TrendTable({ caption, points, format, compare }) {
  return (
    <DataTable caption={caption} rowKey="label" rows={points.filter(point => point.current !== null)} pageSize={8} stack="never" columns={[
      { key: 'label', header: 'Period', primary: true },
      { key: 'current', header: 'This period', align: 'end', render: row => format(row.current) },
      ...(compare ? [{ key: 'previous', header: 'Period before', align: 'end', render: row => format(row.previous) }] : []),
    ]} />
  );
}

const ACTIVITY_ICONS = { order: ShoppingBag, repair: Wrench };

function Activity({ items }) {
  if (!items.length) return <p className="ad-empty">Nothing has happened recently.</p>;
  return (
    <ol className="ad-activity">
      {items.map(item => {
        const Icon = ACTIVITY_ICONS[item.kind];
        return (
          <li key={item.id}>
            <span className="ad-activity__icon" aria-hidden="true"><Icon size={15} /></span>
            <div>
              <RecordButton type={item.record.type} id={item.record.id}>{item.text}</RecordButton>
              <p>{item.detail} · <time dateTime={item.at}>{formatShortDateTime(item.at)}</time></p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
