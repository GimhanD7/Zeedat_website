import { useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Button, Checkbox, ErrorState, IconButton, Select, Skeleton, TextField, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { SPEC_TEMPLATES } from '../../../config/productDetail.js';
import { navCategories } from '../../../config/navigation.js';
import { deleteTaxonomy, getCatalogueOptions, moveCategory, saveTaxonomy } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { number } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import ProductNav from './ProductNav.jsx';

const TEMPLATE_OPTIONS = Object.keys(SPEC_TEMPLATES).map(value => ({ value, label: navCategories.find(item => item.slug === value)?.label || value }));

/** Add or edit a category. New products in it use the chosen specification form. */
function CategoryDialog({ category, onClose, onSaved }) {
  const [form, setForm] = useState(() => structuredClone(category));
  const [draft, setDraft] = useState('');
  const set = changes => setForm(current => ({ ...current, ...changes }));
  function addSub() {
    const label = draft.trim().slice(0, 60);
    if (label && !form.subcategories.some(item => item.label.toLowerCase() === label.toLowerCase())) set({ subcategories: [...form.subcategories, { slug: null, label }] });
    setDraft('');
  }
  return (
    <ActionDialog open size="md" onClose={onClose} title={category.slug ? `Edit ${category.label}` : 'Add category'} confirmLabel="Save category" cancelLabel="Cancel"
      onConfirm={async () => { await saveTaxonomy('category', category.slug || null, form); toast.success('Category saved', { message: form.label }); onSaved(); }}>
      {({ errors }) => (
        <>
          <TextField id="category-label" label="Name" value={form.label} maxLength={60} autoComplete="off" error={errors.label} onChange={event => set({ label: event.target.value })} />
          <Select id="category-template" label="Specification form" value={form.template} error={errors.template} hint="Decides which specification fields its products have." onChange={event => set({ template: event.target.value })} options={[{ value: '', label: 'Choose a form' }, ...TEMPLATE_OPTIONS]} />
          <Checkbox label="Show in the store" checked={form.visible} onChange={event => set({ visible: event.target.checked })} />
          <fieldset className="ad-spec">
            <legend>Sub-categories</legend>
            <div className="ad-options__add">
              <TextField id="category-sub" label="New sub-category" value={draft} maxLength={60} autoComplete="off" error={errors.subcategories} onChange={event => setDraft(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addSub(); } }} />
              <Button variant="outline" onClick={addSub}>Add</Button>
            </div>
            <ul className="ad-chips" aria-label="Sub-categories">
              {form.subcategories.map(item => <li key={item.label}>{item.label}<button type="button" onClick={() => { set({ subcategories: form.subcategories.filter(other => other !== item) }); document.getElementById('category-sub')?.focus(); }}><X size={14} aria-hidden="true" /><span className="zd-visually-hidden">Remove {item.label}</span></button></li>)}
            </ul>
          </fieldset>
        </>
      )}
    </ActionDialog>
  );
}

function BrandDialog({ brand, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({ ...brand }));
  return (
    <ActionDialog open onClose={onClose} title={brand.slug ? `Edit ${brand.name}` : 'Add brand'} confirmLabel="Save brand" cancelLabel="Cancel"
      onConfirm={async () => { await saveTaxonomy('brand', brand.slug || null, form); toast.success('Brand saved', { message: form.name }); onSaved(); }}>
      {({ errors }) => (
        <>
          <TextField id="brand-name" label="Name" value={form.name} maxLength={60} autoComplete="off" error={errors.name} onChange={event => setForm({ ...form, name: event.target.value })} />
          <Checkbox label="Show in the store" checked={form.visible} onChange={event => setForm({ ...form, visible: event.target.checked })} />
        </>
      )}
    </ActionDialog>
  );
}

/** Shared page for both lists: kind is 'category' or 'brand'. */
function TaxonomyPage({ kind }) {
  const isCategory = kind === 'category';
  const nameKey = isCategory ? 'label' : 'name';
  const { data, error, loading, reload } = useAdminData(() => getCatalogueOptions(), []);
  const manage = can(useAdminStore(state => state.session), 'products.manage');
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const rows = data?.[isCategory ? 'categories' : 'brands'];
  const move = async (row, step) => { await moveCategory(row.slug, step); reload(); };

  const columns = [
    { key: nameKey, header: 'Name', primary: true, sortable: !isCategory, render: row => <strong>{row[nameKey]}</strong> },
    ...(isCategory ? [
      { key: 'subcategories', header: 'Sub-categories', render: row => number(row.subcategories.length) },
      { key: 'template', header: 'Specification form', render: row => TEMPLATE_OPTIONS.find(item => item.value === row.template)?.label },
    ] : []),
    { key: 'productCount', header: 'Products', align: 'end', sortable: !isCategory, render: row => (row.productCount ? <a className="ad-link" href={`${adminHref('products')}?${kind}=${row.slug}`}>{number(row.productCount)}</a> : '0') },
    { key: 'visible', header: 'In the store', render: row => <Status tone={row.visible ? 'done' : 'idle'}>{row.visible ? 'Shown' : 'Hidden'}</Status> },
    ...(manage ? [{ key: 'actions', header: 'Actions', render: row => {
      const index = rows.indexOf(row);
      return (
        <span className="ad-row-actions">
          {isCategory && <><IconButton label={`Move ${row.label} up`} icon={<ArrowUp size={16} />} disabled={index === 0 || loading} onClick={() => move(row, -1)} /><IconButton label={`Move ${row.label} down`} icon={<ArrowDown size={16} />} disabled={index === rows.length - 1 || loading} onClick={() => move(row, 1)} /></>}
          <IconButton label={`Edit ${row[nameKey]}`} icon={<Pencil size={16} />} onClick={() => setEditing(row)} />
          <IconButton label={`Delete ${row[nameKey]}`} icon={<Trash2 size={16} />} onClick={() => setDeleting(row)} />
        </span>
      );
    } }] : []),
  ];
  const Dialog = isCategory ? CategoryDialog : BrandDialog;
  const blank = isCategory ? { slug: null, label: '', template: '', visible: true, subcategories: [] } : { slug: null, name: '', visible: true };

  return (
    <AdminPage title={isCategory ? 'Categories' : 'Brands'} description={isCategory ? 'The order here is the order in the store menu.' : 'Brands that products can belong to.'}
      actions={manage && <Button size="sm" iconStart={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing(blank)}>{isCategory ? 'Add category' : 'Add brand'}</Button>}>
      <ProductNav />
      {error ? <ErrorState compact title="The list could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>
        : !rows ? <Skeleton height="18rem" /> : <div className="ad-card ad-list"><DataTable caption={isCategory ? 'Categories' : 'Brands'} rows={rows} rowKey="slug" columns={columns} /></div>}
      {editing && <Dialog key={editing.slug || 'new'} {...{ [kind]: editing }} onClose={() => setEditing(null)} onSaved={reload} />}
      <ActionDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} danger title={`Delete ${deleting?.[nameKey]}?`} confirmLabel={`Delete ${kind}`}
        onConfirm={async () => { await deleteTaxonomy(kind, deleting.slug); toast.success(isCategory ? 'Category deleted' : 'Brand deleted', { message: deleting[nameKey] }); reload(); }}>
        <p>This can’t be undone. {deleting?.productCount ? `It still has ${deleting.productCount} products, so it can only be hidden.` : 'No products use it.'}</p>
      </ActionDialog>
    </AdminPage>
  );
}

export const CategoriesPage = () => <TaxonomyPage key="category" kind="category" />;
export const BrandsPage = () => <TaxonomyPage key="brand" kind="brand" />;
