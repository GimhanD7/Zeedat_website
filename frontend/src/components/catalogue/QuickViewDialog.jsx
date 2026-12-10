import { useState } from 'react';
import { ArrowRight, Heart, ShoppingBag } from 'lucide-react';
import { Button, ImagePlaceholder, Modal, Price, ResponsiveImage } from '../ui/index.js';
import { getSpecFilters, specValueLabel } from '../../config/catalogue.js';
import { defaultVariant, findVariant, isVariantPurchasable, selectionOf } from '../../utils/variants.js';
import VariantSelector from '../product/VariantSelector.jsx';
import { StockStatus } from './CatalogueCard.jsx';
import { addProductToCart, toggleCompare, toggleWishlist, useCompared, useWishlisted } from './productActions.js';

/**
 * Product quick view: image, price, availability, key specifications, variant
 * choice and the main actions without leaving the listing. Price and stock
 * follow the chosen variant; the full page has the gallery and all details.
 */
export default function QuickViewDialog({ product, onClose }) {
  const [selection, setSelection] = useState(() => selectionOf(defaultVariant(product)));
  const wishlisted = useWishlisted(product?.id);
  const compared = useCompared(product?.id);
  if (!product) return null;

  const variant = findVariant(product, selection) || defaultVariant(product);
  const orderable = isVariantPurchasable(variant);
  const specs = getSpecFilters(product.categorySlug)
    .map(filter => ({ key: filter.key, label: filter.label, value: specValueLabel(product.categorySlug, filter.key, variant?.specs?.[filter.key] ?? product.specs?.[filter.key]) }))
    .filter(spec => spec.value);

  function add() {
    if (addProductToCart(product, { variant })) onClose();
  }

  return (
    <Modal open onClose={onClose} size="lg" title={product.name} description={[product.brand, product.category].filter(Boolean).join(' · ')} closeLabel="Close quick view" className="ct-quick-dialog">
      <div className="ct-quick">
        <div className="ct-quick__media">
          {product.image
            ? <ResponsiveImage src={product.image} alt={product.alt} sizes="(min-width: 768px) 400px, 100vw" />
            : <ImagePlaceholder label="Product image to come" />}
        </div>
        <div className="ct-quick__details">
          <div className="ct-quick__price" aria-live="polite" aria-atomic="true">
            <Price amount={variant?.price ?? null} compareAt={variant?.compareAt ?? null} currency={product.currency} note={product.isSample && variant?.price != null ? 'Sample price' : undefined} />
            <StockStatus value={variant?.availability} />
          </div>

          {specs.length > 0 && (
            <dl className="ct-spec-list">
              {specs.map(spec => <div key={spec.key}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>)}
            </dl>
          )}

          <VariantSelector product={product} selection={selection} onChange={setSelection} idPrefix={`quick-${product.id}`} compact />

          <div className="ct-quick__actions">
            {orderable
              ? <Button iconStart={<ShoppingBag size={18} aria-hidden="true" />} onClick={add}>Add to cart</Button>
              : <Button disabled>Unavailable</Button>}
            <Button variant="outline" aria-pressed={wishlisted} iconStart={<Heart size={18} fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />}
              onClick={() => toggleWishlist(product)}>{wishlisted ? 'Saved' : 'Save'}<span className="zd-visually-hidden"> to wishlist</span></Button>
          </div>
          <label className="ct-compare">
            <input type="checkbox" checked={compared} onChange={() => toggleCompare(product)} />
            <span>Add to comparison</span>
          </label>

          {product.isSample && <p className="zd-caption ct-quick__note">Sample product: the name, brand, price, availability and specifications are placeholders for testing the store.</p>}
          {product.detailHref && (
            <a className="ct-quick__more" href={product.detailHref} onClick={onClose}>
              View full details <ArrowRight size={16} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </Modal>
  );
}
