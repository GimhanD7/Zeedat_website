import { Button, Drawer, Skeleton } from '../../components/ui/index.js';
import { getAdminRecord } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { formatShortDateTime } from '../../utils/dates.js';
import { adminHref } from '../../utils/routes.js';
import { fulfilmentLabel, money } from '../format.js';
import useAdminData from '../hooks/useAdminData.js';

const PATHS = { order: 'orders', repair: 'repairs', product: 'products' };
const TITLES = { order: 'Order', repair: 'Repair request', product: 'Product' };

function details(record) {
  switch (record.type) {
    case 'order': return [['Status', record.statusLabel], ['Placed', formatShortDateTime(record.createdAt)], ['Customer', record.customer], ['Fulfilment', fulfilmentLabel(record.fulfilment)]];
    case 'repair': return [['Stage', record.statusLabel], ['Received', formatShortDateTime(record.createdAt)], ['Customer', record.customer], ['Device', record.device], ['Device type', record.deviceType]];
    default: return [['Status', record.statusLabel], ['SKU', record.variantCount > 1 ? `${record.sku} and ${record.variantCount - 1} more` : record.sku], ['In stock', String(record.quantity)], ['Price', record.price === null ? 'Not set' : `${record.variantCount > 1 ? 'From ' : ''}${money(record.price)}`]];
  }
}

/** Read-only summary of an order, repair or product, opened from tables, search and notifications. */
export default function RecordDrawer() {
  const open = useAdminStore(state => state.record);
  const close = useAdminStore(state => state.closeRecord);
  return (
    <Drawer open={Boolean(open)} onClose={close} title={open ? TITLES[open.type] : ''} description={open?.type === 'product' ? undefined : open?.id} closeLabel="Close details">
      {open && <RecordDetails key={`${open.type}-${open.id}`} {...open} />}
    </Drawer>
  );
}

function RecordDetails({ type, id }) {
  const { data, error, reload } = useAdminData(signal => getAdminRecord(type, id, signal), [type, id]);
  if (error) return <div role="alert"><p>{error.message}</p>{error.status !== 403 && error.status !== 404 && <Button size="sm" variant="outline" onClick={reload}>Try again</Button>}</div>;
  if (!data) return <div aria-busy="true"><p className="zd-visually-hidden" role="status">Loading details…</p><Skeleton height="10rem" /></div>;
  return (
    <div className="ad-record">
      {type === 'product' && <h3 className="ad-record__name">{data.name}</h3>}
      <dl className="ad-record__list">{details(data).map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
      {data.lines && (
        <>
          <h3 className="ad-record__subtitle">Items</h3>
          <ul className="ad-record__lines">
            {data.lines.map((line, index) => <li key={index}><span>{line.quantity} × {line.name}</span><span>{money(line.unitPrice * line.quantity)}</span></li>)}
            <li className="is-total"><span>Total</span><span>{money(data.total)}</span></li>
          </ul>
        </>
      )}
      <Button href={adminHref(PATHS[type], id)} onClick={() => useAdminStore.getState().closeRecord()}>Open full {type === 'repair' ? 'request' : type}</Button>
    </div>
  );
}
