import { X } from 'lucide-react';
import { Button } from '../ui/index.js';
import { MAX_COMPARE, MIN_COMPARE, compareGroupLabel } from '../../config/compare.js';
import { useCompareStore } from '../../store/compareStore.js';
import useProducts from '../../hooks/useProducts.js';
import { compareHref } from '../../utils/routes.js';
import CompareThumb from '../compare/CompareThumb.jsx';

/**
 * Floating comparison tray, rendered by MainLayout on every page except the
 * comparison itself once a product is selected. Lists the selection and
 * links to the side-by-side table when two or more products are chosen.
 */
export default function CompareTray() {
  const productIds = useCompareStore(state => state.productIds);
  const group = useCompareStore(state => state.group);
  const remove = useCompareStore(state => state.remove);
  const clear = useCompareStore(state => state.clear);
  const products = useProducts(productIds).products;
  if (!products.length) return null;
  const ready = products.length >= MIN_COMPARE;

  return (
    <section className="ct-tray zd-tone-dark" aria-label="Product comparison">
      <div className="zd-container ct-tray__inner">
        <p className="ct-tray__title">
          <strong>Compare</strong> <span>{products.length} of {MAX_COMPARE} · {compareGroupLabel(group)}</span>
        </p>
        <ul className="ct-tray__list">
          {products.map(product => (
            <li key={product.id}>
              <span className="ct-tray__thumb"><CompareThumb product={product} /></span>
              <span className="ct-tray__name">{product.name}</span>
              <button type="button" className="ct-tray__remove" onClick={() => remove(product.id)} aria-label={`Remove ${product.name} from comparison`}><X size={16} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <div className="ct-tray__actions">
          <button type="button" className="zd-link zd-small" onClick={clear}>Clear<span className="zd-visually-hidden"> comparison</span></button>
          {ready
            ? <Button size="sm" href={compareHref()}>Compare now</Button>
            : <Button size="sm" disabled>Compare now</Button>}
        </div>
        {!ready && <p className="ct-tray__hint">Select at least two products to compare.</p>}
      </div>
    </section>
  );
}
