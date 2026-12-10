import { useState } from 'react';
import { Archive, Copy, Package, Pencil, Plus, RotateCcw } from 'lucide-react';
import { Button, IconButton, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { PRODUCT_STATUSES, STOCK_STATES } from '../../../config/adminProducts.js';
import { duplicateProduct, getCatalogueOptions, listProducts, setProductStatus } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { productTone, Status, stockTone } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import FilterBar from '../../components/FilterBar.jsx';
import { FilterSelect, ListSearch, ListState } from '../../components/ListControls.jsx';
import { money, number } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import useListQuery from '../../hooks/useListQuery.js';
import ProductNav from './ProductNav.jsx';

const PROMO_LABELS = { running: 'Promotion on', scheduled: 'Promotion scheduled', ended: 'Promotion ended' };

export default function ProductsPage() {
  const { query, update, key } = useListQuery();
  const { data, error, loading, reload } = useAdminData(signal => listProducts(query, signal), [key]);
  const { data: options } = useAdminData(() => getCatalogueOptions(), []);
  const manage = can(useAdminStore(state => state.session), 'products.manage');
  const [archiving, setArchiving] = useState(null);

  async function restore(row) {
    try {
      await setProductStatus(row.id, 'draft', { version: row.version });
      toast.success('Product restored as a draft', { message: row.name });
      reload();
    } catch (failure) { toast.error('The product was not restored', { message: failure.message }); }
  }
  async function duplicate(row) {
    try {
      const copy = await duplicateProduct(row.id);
      toast.success('Draft copy created', { message: 'Add its SKUs before you publish it.' });
      window.location.hash = adminHref('products', copy.id);
    } catch (failure) { toast.error('The product was not copied', { message: failure.message }); }
  }

  const columns = [
    { key: 'name', header: 'Product', primary: true, sortable: true, render: row => (
      <span className="ad-product">
        <span className="ad-product__image" aria-hidden="true">{row.image ? <img src={row.image} alt="" loading="lazy" /> : <Package size={18} />}</span>
        <span><a className="ad-link" href={adminHref('products', row.id)}>{row.name}</a><span className="ad-muted ad-block">{row.sku || 'No SKU'}{row.variantCount > 1 ? ` and ${row.variantCount - 1} more` : ''}</span></span>
      </span>
    ) },
    { key: 'category', header: 'Category', render: row => <>{row.categoryLabel}<span className="ad-muted ad-block">{row.brandLabel}</span></> },
    { key: 'status', header: 'Status', render: row => <Status tone={productTone(row.status)}>{row.statusLabel}</Status> },
    { key: 'quantity', header: 'Stock', align: 'end', sortable: true, render: row => <Status tone={stockTone(row.stockState)}>{row.quantity ? number(row.quantity) : 'Out of stock'}{row.quantity > 0 && row.stockState === 'low' ? ', low' : ''}</Status> },
    { key: 'price', header: 'Price', align: 'end', sortable: true, render: row => <>{row.priceFrom === null ? <span className="ad-muted">Not set</span> : `${row.priceTo !== row.priceFrom ? 'From ' : ''}${money(row.priceFrom)}`}{row.promo !== 'none' && <span className="ad-muted ad-block">{PROMO_LABELS[row.promo]}</span>}</> },
    { key: 'updatedAt', header: 'Updated', sortable: true, wide: true, render: row => formatShortDateTime(row.updatedAt) },
    ...(manage ? [{ key: 'actions', header: 'Actions', render: row => (
      <span className="ad-row-actions">
        <a className="zd-icon-button" href={adminHref('products', row.id)} title="Edit"><Pencil size={16} aria-hidden="true" /><span className="zd-visually-hidden">Edit {row.name}</span></a>
        <IconButton label={`Duplicate ${row.name}`} icon={<Copy size={16} />} onClick={() => duplicate(row)} />
        {row.status === 'archived'
          ? <IconButton label={`Restore ${row.name}`} icon={<RotateCcw size={16} />} onClick={() => restore(row)} />
          : <IconButton label={`Archive ${row.name}`} icon={<Archive size={16} />} onClick={() => setArchiving(row)} />}
      </span>
    ) }] : []),
  ];

  return (
    <AdminPage title="Products" description="Add, edit, publish and archive what the store sells."
      actions={manage && <Button size="sm" href={adminHref('products', 'new')} iconStart={<Plus size={16} aria-hidden="true" />}>Add product</Button>}>
      <ProductNav />
      <FilterBar label="Product filters">
        <ListSearch label="Search products" placeholder="Name, SKU or brand" value={query.q} onChange={q => update({ q })} />
        <FilterSelect label="Status" all="All except archived" value={query.status} onChange={status => update({ status })}
          options={PRODUCT_STATUSES.map(({ value, label }) => ({ value, label: data ? `${label} (${data.counts[value]})` : label }))} />
        <FilterSelect label="Category" all="All categories" value={query.category} onChange={category => update({ category })} options={(options?.categories || []).map(item => ({ value: item.slug, label: item.label }))} />
        <FilterSelect label="Brand" all="All brands" value={query.brand} onChange={brand => update({ brand })} options={(options?.brands || []).map(item => ({ value: item.slug, label: item.name }))} />
        <FilterSelect label="Stock" all="Any stock" value={query.stock} onChange={stock => update({ stock })} options={STOCK_STATES} />
      </FilterBar>
      <ListState data={data} error={error} loading={loading} reload={reload} noun="product">
        {data && <DataTable caption="Products" rows={data.items} columns={columns} remote={{ ...data, sort: query.sort || 'updatedAt:desc', onChange: update }} emptyText="No products match. Clear a filter or change the search." />}
      </ListState>
      <ActionDialog open={Boolean(archiving)} onClose={() => setArchiving(null)} title="Archive this product?" confirmLabel="Archive product"
        onConfirm={async () => { await setProductStatus(archiving.id, 'archived', { version: archiving.version }); toast.success('Product archived', { message: archiving.name }); reload(); }}>
        <p><strong>{archiving?.name}</strong> leaves the store. Its orders, stock record and history are kept, and you can restore it as a draft.</p>
      </ActionDialog>
    </AdminPage>
  );
}
