import { useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router';
import { Button, EmptyState, ErrorState, ErrorSummary, Select, Skeleton, TextArea, TextField, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { productStatusLabel, WARRANTY_PROVIDERS, WARRANTY_TYPES } from '../../../config/adminProducts.js';
import { getCatalogueOptions, getProduct, saveProduct, setProductStatus } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { emptyProduct, promoState, specFieldsFor, stockOf, validateProduct } from '../../../utils/adminProduct.js';
import { formatShortDateTime, todayInSriLanka } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import { Facts, productTone, Status } from '../../components/Bits.jsx';
import Panel from '../../components/Panel.jsx';
import { number } from '../../format.js';
import useAdminData from '../../hooks/useAdminData.js';
import useUnsavedGuard from '../../hooks/useUnsavedGuard.jsx';
import ProductImages from './ProductImages.jsx';
import VariantEditor from './VariantEditor.jsx';

const BACK = { href: adminHref('products'), label: 'Products' };

/** Add (no id) and edit. Loads the product and the category and brand lists, then shows the form. */
export default function ProductFormPage() {
  const { productId } = useParams();
  const { data, error, reload } = useAdminData(async signal => {
    const [product, options] = await Promise.all([productId ? getProduct(productId, signal) : emptyProduct(), getCatalogueOptions()]);
    return { product, options };
  }, [productId]);
  if (error) {
    return (
      <AdminPage title={error.status === 404 ? 'Product not found' : 'Product'} back={BACK}>
        {error.status === 404 ? <EmptyState compact title="There is no product at this address" /> : <ErrorState compact title="The product could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>}
      </AdminPage>
    );
  }
  if (!data) return <div className="ad-page" aria-busy="true"><p className="zd-visually-hidden" role="status">Loading the product…</p><Skeleton height="2.5rem" width="18rem" /><Skeleton height="24rem" /></div>;
  return <ProductForm key={data.product.id || 'new'} initial={data.product} options={data.options} />;
}

function ProductForm({ initial, options }) {
  const [saved, setSaved] = useState(initial);
  const [product, setProduct] = useState(initial);
  const [attempt, setAttempt] = useState(null); // null | 'draft' | 'publish': which rules the shown errors follow
  const [serverErrors, setServerErrors] = useState({});
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null); // 'publish' | 'draft' | 'archived'
  const summaryRef = useRef(null);
  const manage = can(useAdminStore(state => state.session), 'products.manage');
  const dirty = JSON.stringify(product) !== JSON.stringify(saved);
  const template = options.categories.find(item => item.slug === product.category)?.template;
  const category = options.categories.find(item => item.slug === product.category);
  const published = product.status === 'published';
  const guard = useUnsavedGuard(dirty && !busy);

  const check = publish => validateProduct(product, { publish, template });
  const errors = { ...(attempt ? check(attempt === 'publish') : {}), ...serverErrors };
  const missing = useMemo(() => Object.keys(validateProduct(product, { publish: true, template })).length, [product, template]);
  const specGroups = useMemo(() => (template ? specFieldsFor(template, product.subcategory) : []), [template, product.subcategory]);

  const set = changes => { setServerErrors({}); setProduct(current => ({ ...current, ...changes })); };
  const field = (name, id = name) => ({ id, value: product[name], error: errors[id], onChange: event => set({ [name]: event.target.value }) });
  const setWarranty = changes => set({ warranty: { ...product.warranty, ...changes } });

  // After the publish dialog closes, which returns focus to its button.
  const focusSummary = () => setTimeout(() => summaryRef.current?.focus(), 80);

  async function save(publish) {
    const rules = publish || published;
    setAttempt(rules ? 'publish' : 'draft');
    setServerErrors({});
    if (Object.keys(check(rules)).length) { focusSummary(); return false; }
    setBusy(publish ? 'publish' : 'save');
    try {
      const next = await saveProduct(product, { publish });
      setSaved(next);
      setProduct(next);
      setAttempt(null);
      toast.success(publish && !published ? 'Product published' : 'Product saved', { message: next.name });
      if (!product.id) window.location.replace(adminHref('products', next.id));
      return true;
    } catch (error) {
      setServerErrors(error.fields || {});
      if (Object.keys(error.fields || {}).length) focusSummary();
      else toast.error('The product was not saved', { message: error.message });
      return false;
    } finally { setBusy(null); }
  }

  async function changeStatus(status) {
    const next = await setProductStatus(product.id, status, { version: product.version });
    setSaved(next);
    setProduct(next);
    toast.success(`Product is now ${productStatusLabel(status).toLowerCase()}`, { message: next.name });
  }

  const promo = promoState(product, todayInSriLanka());
  const stock = product.variants.reduce((sum, variant) => sum + stockOf(variant), 0);

  return (
    <AdminPage title={saved.id ? saved.name : 'Add product'} back={BACK} description={saved.id ? `Last saved ${formatShortDateTime(saved.updatedAt)}` : 'Save a draft at any time. Publishing asks for everything shoppers need.'}>
      {guard}
      <ErrorSummary ref={summaryRef} errors={errors} className="ad-summary" title={attempt === 'publish' ? 'Complete these before the product is published' : 'Check the highlighted fields'} />
      <form className="ad-columns" noValidate onSubmit={event => { event.preventDefault(); save(false); }}>
        <fieldset className="ad-columns__main ad-plain" disabled={!manage || Boolean(busy)}>
          <legend className="zd-visually-hidden">Product details</legend>
          <Panel title="Basics">
            <div className="ad-form">
              <TextField label="Product name" maxLength={120} autoComplete="off" {...field('name')} />
              <div className="ad-form__row">
                <Select label="Category" {...field('category')} onChange={event => set({ category: event.target.value, subcategory: '' })}
                  options={[{ value: '', label: 'Choose a category' }, ...options.categories.map(item => ({ value: item.slug, label: item.label }))]} />
                <Select label="Sub-category" {...field('subcategory')} disabled={!category} options={[{ value: '', label: category ? 'Choose a sub-category' : 'Choose a category first' }, ...(category?.subcategories || []).map(item => ({ value: item.slug, label: item.label }))]} />
                <Select label="Brand" {...field('brand')} options={[{ value: '', label: 'Choose a brand' }, ...options.brands.map(item => ({ value: item.slug, label: item.name }))]} />
              </div>
              <TextArea label="Description" rows={5} hint="Facts only: what it is, what it does, who it suits." {...field('description')} />
            </div>
          </Panel>

          <Panel title="Specifications" description={category ? `Fields for ${category.label}. “Required” fields are needed to publish.` : undefined}>
            {!template ? <p className="ad-empty">Choose a category to see its specification fields.</p> : specGroups.map(group => (
              <fieldset key={group.title} className="ad-spec">
                <legend>{group.title}</legend>
                <div className="ad-form__row">
                  {group.fields.map(item => {
                    const props = {
                      id: `spec-${item.key}`, error: errors[`spec-${item.key}`], value: product[item.store][item.key] || '', hint: item.required ? 'Required' : undefined,
                      onChange: event => set({ [item.store]: { ...product[item.store], [item.key]: event.target.value } }),
                    };
                    return item.kind === 'select'
                      ? <Select key={item.key} label={item.label} {...props} options={[{ value: '', label: 'Not set' }, ...item.options]} />
                      : <TextField key={item.key} label={item.label} {...props} maxLength={200} autoComplete="off" />;
                  })}
                </div>
              </fieldset>
            ))}
          </Panel>

          <VariantEditor product={product} errors={errors} onChange={set} />

          <Panel title="Promotion dates" description="For the promotional prices above. Leave a date empty for no limit.">
            <div className="ad-form">
              <div className="ad-form__row">
                <TextField type="date" label="Starts on" {...field('promoFrom')} />
                <TextField type="date" label="Ends on" {...field('promoTo')} />
              </div>
              <p className="ad-muted">{{ none: 'No promotional price is set.', scheduled: 'The promotion has not started yet.', running: 'The promotion is on today.', ended: 'The promotion has ended. Regular prices apply.' }[promo]}</p>
            </div>
          </Panel>

          <ProductImages images={product.images} errors={errors} onChange={images => set({ images })} />

          <Panel title="Warranty">
            <div className="ad-form">
              <Select id="warrantyType" label="Warranty" value={product.warranty.type} onChange={event => setWarranty({ type: event.target.value })} options={WARRANTY_TYPES} hint={WARRANTY_TYPES.find(item => item.value === product.warranty.type).description} />
              {product.warranty.type === 'period' && (
                <>
                  <div className="ad-form__row">
                    <TextField id="warrantyMonths" label="Length in months" inputMode="numeric" value={product.warranty.months} error={errors.warrantyMonths} onChange={event => setWarranty({ months: event.target.value })} />
                    <Select id="warrantyProvider" label="Provided by" value={product.warranty.provider} error={errors.warrantyProvider} onChange={event => setWarranty({ provider: event.target.value })} options={[{ value: '', label: 'Choose a provider' }, ...WARRANTY_PROVIDERS]} />
                  </div>
                  <TextArea id="warrantyNotes" label="What it covers" optional rows={3} maxLength={500} value={product.warranty.notes} onChange={event => setWarranty({ notes: event.target.value })} hint="Use wording approved for customers." />
                </>
              )}
            </div>
          </Panel>
        </fieldset>

        <div className="ad-columns__side">
          <Panel title="Status">
            <Facts items={[['Status', <Status tone={productTone(product.status)}>{productStatusLabel(product.status)}</Status>], ['Ready to publish', missing ? `${missing} ${missing === 1 ? 'field' : 'fields'} to complete` : 'Yes'], ['In stock', number(stock)]]} />
            {manage && (
              <div className="ad-stack">
                {published ? <Button type="submit" block loading={busy === 'save'} disabled={!dirty}>Save changes</Button> : (
                  <>
                    {product.status !== 'archived' && <Button block loading={busy === 'publish'} onClick={() => setConfirm('publish')}>Publish product</Button>}
                    <Button type="submit" variant="outline" block loading={busy === 'save'} disabled={!dirty && Boolean(product.id)}>{product.status === 'archived' ? 'Save changes' : 'Save draft'}</Button>
                  </>
                )}
                {product.id && published && <Button variant="outline" block disabled={dirty} onClick={() => setConfirm('draft')}>Unpublish</Button>}
                {product.id && product.status !== 'archived' && <Button variant="outline" block disabled={dirty} onClick={() => setConfirm('archived')}>Archive</Button>}
                {product.status === 'archived' && <Button variant="outline" block disabled={dirty} onClick={() => changeStatus('draft').catch(error => toast.error('The product was not restored', { message: error.message }))}>Restore as draft</Button>}
                {dirty && product.id && <p className="ad-muted">Save your changes before you change the status.</p>}
              </div>
            )}
            {!manage && <p className="ad-muted">You can view products but not change them.</p>}
          </Panel>
          <Panel title="Stock" description="Counts change only through stock adjustments, so each change has a reason.">
            {product.id ? <a className="ad-link" href={`${adminHref('inventory')}?q=${encodeURIComponent(product.variants[0].sku || product.name)}`}>Open in inventory</a> : <p className="ad-muted">Save the product first. It starts with no stock.</p>}
          </Panel>
          {product.id && <AuditTrail type="product" id={product.id} version={saved.version} />}
        </div>
      </form>

      <ActionDialog open={confirm === 'publish'} onClose={() => setConfirm(null)} title="Publish this product?" confirmLabel="Publish product"
        onConfirm={async () => { save(true); }}>
        <p>It appears in the store as soon as it is saved. Check the prices and SKUs first.</p>
      </ActionDialog>
      <ActionDialog open={confirm === 'draft'} onClose={() => setConfirm(null)} title="Take this product off the store?" confirmLabel="Unpublish product" onConfirm={() => changeStatus('draft')}>
        <p>Shoppers can no longer see or buy it. Orders already placed are not affected.</p>
      </ActionDialog>
      <ActionDialog open={confirm === 'archived'} onClose={() => setConfirm(null)} title="Archive this product?" confirmLabel="Archive product" onConfirm={() => changeStatus('archived')}>
        <p>It leaves the store and the product list. Its orders and stock record are kept, and you can restore it as a draft.</p>
      </ActionDialog>
    </AdminPage>
  );
}
