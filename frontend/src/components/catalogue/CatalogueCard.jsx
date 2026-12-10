import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Badge, Button, IconButton, ImagePlaceholder, Price, ResponsiveImage } from '../ui/index.js';
import { availabilityLabel, getSpecFilters, specValueLabel } from '../../config/catalogue.js';
import { cx } from '../../utils/cx.js';
import { addProductToCart, toggleCompare, toggleWishlist, useCompared, useWishlisted } from './productActions.js';

/** Ordered, human-readable spec values for a product, e.g. ['256 GB', '8 GB RAM', '5G']. */
export function specSummary(product, limit = 3) {
  return getSpecFilters(product.categorySlug)
    .map(filter => specValueLabel(product.categorySlug, filter.key, product.specs?.[filter.key], { withSuffix: true }))
    .filter(Boolean)
    .slice(0, limit);
}

export function StockStatus({ value, className }) {
  const label = availabilityLabel(value);
  if (!label) return null;
  return <p className={cx('ct-stock', `ct-stock--${value}`, className)}>{label}</p>;
}

/**
 * Catalogue product card in grid or list layout. The title stretches over the
 * card (one tab stop to open the product); wishlist, compare, quick view and
 * add-to-cart sit above it. Without a detail page the title opens quick view.
 */
export default function CatalogueCard({ product, view = 'grid', onQuickView, priority = false }) {
  const wishlisted = useWishlisted(product.id);
  const compared = useCompared(product.id);
  const specs = specSummary(product, view === 'list' ? 5 : 3);
  const openQuickView = () => onQuickView(product);
  const name = <span className="zd-visually-hidden">: {product.name}</span>;

  return (
    <article className={cx('ct-card', `ct-card--${view}`, product.availability === 'out-of-stock' && 'is-unavailable')}>
      <div className="ct-card__media">
        {product.image
          ? <ResponsiveImage src={product.image} alt={product.alt} priority={priority}
            sizes={view === 'list' ? '(min-width: 768px) 220px, 120px' : '(min-width: 1280px) 300px, (min-width: 768px) 30vw, 50vw'} />
          : <ImagePlaceholder decorative label="Image to come" />}
        {product.availability !== 'in-stock' && (
          <div className="ct-card__badges"><Badge variant={product.availability === 'out-of-stock' ? 'dark' : 'neutral'}>{availabilityLabel(product.availability)}</Badge></div>
        )}
        <IconButton className={cx('ct-card__wish', wishlisted && 'is-active')} label={`Save to wishlist: ${product.name}`} aria-pressed={wishlisted}
          icon={<Heart size={20} fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />} onClick={() => toggleWishlist(product)} />
      </div>

      <div className="ct-card__body">
        <p className="ct-card__meta">{[product.brand, product.category].filter(Boolean).join(' · ')}</p>
        <h3 className="ct-card__title">
          {product.detailHref
            ? <a href={product.detailHref}>{product.name}</a>
            : <button type="button" onClick={openQuickView} aria-haspopup="dialog">{product.name}</button>}
        </h3>
        {specs.length > 0 && <ul className="ct-card__specs" aria-label="Key specifications">{specs.map(spec => <li key={spec}>{spec}</li>)}</ul>}
        <div className="ct-card__purchase">
          <Price amount={product.price} compareAt={product.compareAt} currency={product.currency} note={product.isSample && product.price !== null ? 'Sample price' : undefined} />
          <StockStatus value={product.availability} />
        </div>
        <div className="ct-card__actions">
          {product.quickAdd && (
            <Button size="sm" iconStart={<ShoppingBag size={16} aria-hidden="true" />} onClick={() => addProductToCart(product)}>Add to cart{name}</Button>
          )}
          {!product.quickAdd && product.purchasable && (
            <Button size="sm" variant="outline" aria-haspopup="dialog" onClick={openQuickView}>Choose options{name}</Button>
          )}
          {!product.purchasable && <Button size="sm" variant="outline" disabled>Unavailable{name}</Button>}
          <IconButton className="ct-card__quick" outline label={`Quick view: ${product.name}`} aria-haspopup="dialog" icon={<Eye size={18} aria-hidden="true" />} onClick={openQuickView} />
        </div>
        <label className="ct-compare">
          <input type="checkbox" checked={compared} onChange={() => toggleCompare(product)} />
          <span>Compare{name}</span>
        </label>
      </div>
    </article>
  );
}
