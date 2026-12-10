import { useEffect, useMemo, useRef, useState } from 'react';
import { Columns3 } from 'lucide-react';
import { Breadcrumbs, Button, Checkbox, Container, EmptyState, ErrorState, Eyebrow, LoadingRegion, Skeleton } from '../components/ui/index.js';
import CompareTable from '../components/compare/CompareTable.jsx';
import ComparePicker from '../components/compare/ComparePicker.jsx';
import { toast } from '../store/toastStore.js';
import { MAX_COMPARE, MIN_COMPARE, compareGroupLabel } from '../config/compare.js';
import { useCompareStore } from '../store/compareStore.js';
import useProducts from '../hooks/useProducts.js';
import { buildComparison, onlyDifferences } from '../utils/compare.js';
import { categoryHref, homeHref, shopHref } from '../utils/routes.js';
import '../styles/catalogue.css';
import '../styles/compare.css';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';

/**
 * #/compare (React Router). Up to MAX_COMPARE products from one compatible
 * group side by side. The selection lives in store/compareStore.js (saved on
 * this device); this page only reads and edits it.
 */
export default function ComparePage() {
  const productIds = useCompareStore(state => state.productIds);
  const group = useCompareStore(state => state.group);
  const store = useCompareStore.getState;
  const { status, products, retry } = useProducts(productIds);
  const comparison = useMemo(() => buildComparison(products), [products]);
  const [highlight, setHighlight] = useState(true);
  const [diffOnly, setDiffOnly] = useState(false);
  const [picker, setPicker] = useState(null); // { replacing: product | null }
  const regionRef = useRef(null);
  const groupLabel = compareGroupLabel(group);

  useEffect(() => {
    document.title = 'Compare products | ZEEDAT';
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return () => { document.title = SITE_TITLE; };
  }, []);

  const enough = products.length >= MIN_COMPARE;
  const filtering = diffOnly && enough;
  const groups = filtering ? onlyDifferences(comparison.groups) : comparison.groups;

  function remove(product) {
    const { items } = store();
    const index = items.findIndex(item => item.productId === product.id);
    if (index === -1) return;
    const item = items[index];
    const fromGroup = group;
    store().remove(product.id);
    toast.info('Removed from comparison', {
      message: product.name,
      action: { label: 'Undo', onClick: () => useCompareStore.getState().restore(item, index, fromGroup) },
    });
    // The column is gone: keep keyboard focus on the table (or the heading once it is empty).
    requestAnimationFrame(() => (regionRef.current?.querySelector('.cw-table') || document.getElementById('page-title'))?.focus({ preventScroll: true }));
  }

  function pick(product) {
    const replacing = picker?.replacing;
    const result = replacing ? store().replace(replacing.id, product) : store().add(product);
    setPicker(null);
    if (result === 'full') toast.info(`Compare up to ${MAX_COMPARE} products`, { message: 'Remove one to add another.' });
    else if (result === 'replaced' || result === 'added') toast.success(replacing ? 'Product replaced' : 'Added to comparison', { message: product.name });
  }

  const breadcrumbs = <Breadcrumbs className="cw-breadcrumbs" items={[{ label: 'Home', href: homeHref() }, { label: 'Compare' }]} />;

  if (status !== 'ready') {
    return (
      <div className="cw-page">
        <Container>
          {breadcrumbs}
          <h1 className="cw-head__title" id="page-title" tabIndex={-1}>Compare products</h1>
          {status === 'error'
            ? <ErrorState title="We couldn’t load your comparison" headingLevel={2} actions={<Button onClick={retry}>Try again</Button>}>Your selection is still saved. Check your connection and try again.</ErrorState>
            : <LoadingRegion loading label="Loading your comparison"><Skeleton height="24rem" /></LoadingRegion>}
        </Container>
      </div>
    );
  }

  if (!products.length) {
    return (
      <div className="cw-page">
        <Container>
          {breadcrumbs}
          <header className="cw-head">
            <Eyebrow>Side by side</Eyebrow>
            <h1 className="cw-head__title" id="page-title" tabIndex={-1}>Compare products</h1>
          </header>
          <EmptyState icon={<Columns3 size={28} />} headingLevel={2} title="Nothing to compare yet"
            actions={<>
              <Button href={categoryHref('smartphones')}>Compare smartphones</Button>
              <Button href={categoryHref('laptops')} variant="secondary">Compare laptops</Button>
              <Button href={shopHref()} variant="outline">Browse all products</Button>
            </>}>
            Tick “Compare” on up to {MAX_COMPARE} products from the same category. Your selection is saved on this device.
          </EmptyState>
        </Container>
      </div>
    );
  }

  const differenceText = !enough ? 'Add another product to see the differences.'
    : comparison.differenceCount === 0 ? 'These products match on every listed row.'
      : `${comparison.differenceCount} of ${comparison.rowCount} rows differ.`;

  return (
    <div className="cw-page">
      <Container>
        {breadcrumbs}
        <header className="cw-head">
          <Eyebrow>Side by side</Eyebrow>
          <h1 className="cw-head__title" id="page-title" tabIndex={-1}>Compare {groupLabel.toLowerCase()}</h1>
          <p className="cw-head__lede">
            {products.length} of {MAX_COMPARE} selected. Values come from each product’s listed specifications; “To be confirmed” means
            ZEEDAT has not confirmed that detail yet. Options such as colour or storage list everything the product is offered in.
          </p>
        </header>

        <div className="cw-toolbar">
          <div className="cw-toolbar__toggles">
            <Checkbox label="Highlight differences" checked={highlight} onChange={event => setHighlight(event.target.checked)} />
            <Checkbox label="Show only differences" checked={diffOnly} disabled={!enough} onChange={event => setDiffOnly(event.target.checked)} />
          </div>
          <p className="cw-toolbar__status" role="status">{differenceText}</p>
          <div className="cw-toolbar__actions">
            {products.length < MAX_COMPARE && <Button size="sm" variant="outline" onClick={() => setPicker({ replacing: null })}>Add a product</Button>}
            <Button size="sm" variant="ghost" onClick={() => store().clear()}>Clear comparison</Button>
          </div>
        </div>

        {products.length > 2 && <p className="cw-scroll-hint">Scroll sideways to see every product.</p>}

        <div ref={regionRef}>
          {filtering && groups.length === 0
            ? <p className="cw-same">These products match on every listed row. Turn off “Show only differences” to see them all.</p>
            : (
              <CompareTable products={products} groups={groups} highlight={highlight}
                captionId="cw-caption" caption={`Comparison of ${products.map(product => product.name).join(', ')}${filtering ? ', showing only rows that differ' : ''}`}
                onRemove={remove} onReplace={product => setPicker({ replacing: product })} onAdd={() => setPicker({ replacing: null })} />
            )}
        </div>

        <p className="cw-footnote">
          Comparisons stay within one category so every row lines up. No scores or ratings are calculated: the table shows the listed details only.
        </p>
      </Container>

      {picker && (
        <ComparePicker group={group} exclude={productIds} replacing={picker.replacing} onPick={pick} onClose={() => setPicker(null)} />
      )}
    </div>
  );
}
