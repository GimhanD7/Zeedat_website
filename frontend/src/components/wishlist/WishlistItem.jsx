import { ShoppingBag, Trash2 } from 'lucide-react';
import { Button, Price, Select } from '../ui/index.js';
import { StockStatus } from '../catalogue/CatalogueCard.jsx';
import { moveWishlistItemToCart, removeFromWishlist, toggleCompare, useCompared } from '../catalogue/productActions.js';
import CompareThumb from '../compare/CompareThumb.jsx';
import { availabilityLabel } from '../../config/catalogue.js';
import { useWishlistStore } from '../../store/wishlistStore.js';
import { productHref } from '../../utils/routes.js';
import {
  axisOptionStates, defaultVariant, findVariant, findVariantById, hasChoices, isVariantPurchasable, selectOption, selectionOf,
} from '../../utils/variants.js';

function optionText(option) {
  if (option.availability === 'out-of-stock') return `${option.label} (${availabilityLabel('out-of-stock').toLowerCase()})`;
  return option.label;
}

/**
 * One saved product. Shows the price and stock of the saved option (or the
 * default one); products with options get a compact chooser whose choice is
 * remembered. "Move to cart" adds that option and removes the item.
 */
export default function WishlistItem({ item, product }) {
  const compared = useCompared(product.id);
  const variant = findVariantById(product, item.variantId) || defaultVariant(product);
  const selection = selectionOf(variant);
  const choices = hasChoices(product);
  const orderable = isVariantPurchasable(variant);
  const idBase = `wl-${product.id}`;
  const reason = !variant || typeof variant.price !== 'number' ? 'Price to be confirmed, so this can’t be ordered yet.'
    : variant.availability === 'out-of-stock' ? (choices ? 'This option is out of stock. Choose another option.' : 'Out of stock.') : null;

  function choose(axisKey, value) {
    const next = findVariant(product, selectOption(product, selection, axisKey, value));
    if (next) useWishlistStore.getState().setVariant(product.id, next.id);
  }

  return (
    <li className="cw-wish">
      <a className="cw-wish__media" href={productHref(product.slug, { variant: choices ? variant?.id : undefined })} tabIndex={-1} aria-hidden="true">
        <span className="cw-thumb cw-thumb--xl"><CompareThumb product={product} sizes="128px" /></span>
      </a>
      <div className="cw-wish__body">
        <div className="cw-wish__info">
          {product.brand && <p className="cw-wish__brand">{product.brand}</p>}
          <h2 className="cw-wish__name"><a href={productHref(product.slug, { variant: choices ? variant?.id : undefined })}>{product.name}</a></h2>
          <div className="cw-wish__status" aria-live="polite" aria-atomic="true">
            <Price amount={variant?.price ?? null} compareAt={variant?.compareAt ?? null} currency={variant?.currency || product.currency}
              note={product.isSample && typeof variant?.price === 'number' ? 'Sample price' : undefined} />
            <StockStatus value={variant?.availability} />
          </div>
        </div>

        {choices && (
          <div className="cw-wish__options">
            {product.variantAxes.map(axis => (
              <Select key={axis.key} id={`${idBase}-${axis.key}`} label={axis.label} value={selection[axis.key] ?? ''}
                options={axisOptionStates(product, selection, axis).map(option => ({ value: option.value, label: optionText(option) }))}
                onChange={event => choose(axis.key, event.target.value)} />
            ))}
          </div>
        )}

        <div className="cw-wish__actions">
          <Button size="sm" disabled={!orderable} onClick={() => moveWishlistItemToCart(product, variant)} iconStart={<ShoppingBag size={16} aria-hidden="true" />}>
            Move to cart<span className="zd-visually-hidden">: {product.name}</span>
          </Button>
          <label className="ct-compare">
            <input type="checkbox" checked={compared} onChange={() => toggleCompare(product)} />
            <span>Compare<span className="zd-visually-hidden"> {product.name}</span></span>
          </label>
          <button type="button" className="cw-tool cw-wish__remove" onClick={() => removeFromWishlist(product)}>
            <Trash2 size={16} aria-hidden="true" />Remove<span className="zd-visually-hidden"> {product.name}</span>
          </button>
        </div>
        {reason && <p className="cw-wish__reason">{reason}</p>}
      </div>
    </li>
  );
}
