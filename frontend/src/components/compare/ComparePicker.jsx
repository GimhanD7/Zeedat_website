import { useState } from 'react';
import { Button, ErrorState, Modal, Price, Skeleton, TextField } from '../ui/index.js';
import { compareGroupLabel } from '../../config/compare.js';
import useAsyncData from '../../hooks/useAsyncData.js';
import { loadComparableProducts } from '../../services/productService.js';
import { StockStatus } from '../catalogue/CatalogueCard.jsx';
import CompareThumb from './CompareThumb.jsx';

const normalise = value => String(value || '').toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Chooses a product to add to the comparison or to replace one column.
 * Only products from the same compatible group are offered, so the
 * specification rows always line up.
 */
export default function ComparePicker({ group, exclude, replacing, onPick, onClose }) {
  const [query, setQuery] = useState('');
  const { status, data, reload } = useAsyncData(() => loadComparableProducts(group, { exclude }), [group, exclude]);
  const candidates = data || [];
  const words = normalise(query).split(' ').filter(Boolean);
  const matches = candidates.filter(product => {
    const text = normalise(`${product.name} ${product.brand || ''} ${product.subcategory || ''}`);
    return words.every(word => text.includes(word));
  });
  const label = compareGroupLabel(group).toLowerCase();

  return (
    <Modal open onClose={onClose} size="lg" className="cw-picker" closeLabel="Close product list"
      title={replacing ? `Replace ${replacing.name}` : 'Add a product to compare'}
      description={`${status === 'ready' ? `Choose from ${candidates.length} ${label}. ` : ''}Products from other categories can’t be compared side by side.`}>
      {status === 'loading' && <div aria-busy="true"><p className="zd-visually-hidden" role="status">Loading products</p><Skeleton height="16rem" /></div>}
      {status === 'error' && <ErrorState title="We couldn’t load the list" actions={<Button onClick={reload}>Try again</Button>}>Check your connection and try again.</ErrorState>}
      {status === 'ready' && <>
      <TextField label="Filter by name or brand" type="search" value={query} onChange={event => setQuery(event.target.value)} autoComplete="off" />
      <p className="cw-picker__count" role="status">{matches.length === candidates.length ? `${matches.length} products` : `${matches.length} of ${candidates.length} products`}</p>
      {matches.length ? (
        <ul className="cw-picker__list">
          {matches.map(product => (
            <li key={product.id} className="cw-picker__item">
              <span className="cw-thumb"><CompareThumb product={product} /></span>
              <div className="cw-picker__text">
                {product.brand && <span className="cw-picker__brand">{product.brand}</span>}
                <span className="cw-picker__name">{product.name}</span>
                <Price amount={product.price} currency={product.currency} className="cw-picker__price" note={product.isSample && product.price !== null ? 'Sample price' : undefined} />
                <StockStatus value={product.availability} />
              </div>
              <Button size="sm" variant="outline" onClick={() => onPick(product)}>
                {replacing ? 'Choose' : 'Add'}<span className="zd-visually-hidden">: {product.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : <p className="cw-picker__empty">No {label} match “{query.trim()}”.</p>}
      </>}
    </Modal>
  );
}
