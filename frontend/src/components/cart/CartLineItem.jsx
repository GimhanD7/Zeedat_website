import { CircleAlert, X } from 'lucide-react';
import { ImagePlaceholder, ResponsiveImage, Select } from '../ui/index.js';
import QuantitySelector from '../product/QuantitySelector.jsx';
import { useCartStore } from '../../store/cartStore.js';
import { resolveCartLine } from '../../services/cartService.js';
import { formatPrice } from '../../utils/formatPrice.js';
import { productHref } from '../../utils/routes.js';
import { variantLabel } from '../../utils/variants.js';
import { cx } from '../../utils/cx.js';
import { changeCartLineVariant, removeCartLine } from './cartActions.js';
import '../../styles/product.css';

function Thumb({ product }) {
  return (
    <span className="ck-thumb">
      {product?.image ? <ResponsiveImage src={product.image} alt="" sizes="96px" /> : <ImagePlaceholder decorative label="" />}
    </span>
  );
}

/**
 * One cart line, re-priced from the catalogue (`line` comes from quoteCart).
 * mode: 'full' (cart page: option change, quantity, remove), 'compact'
 * (mini cart: quantity and remove) or 'readonly' (checkout and confirmation).
 */
export default function CartLineItem({ line, mode = 'full', idPrefix = 'cart' }) {
  const { product } = line;
  const loading = !product && !line.issue;
  const name = product?.name || (loading ? 'Loading this item…' : 'Product no longer listed');
  const href = product?.slug ? productHref(product.slug, { variant: product.variants?.length > 1 ? line.variant?.id : undefined }) : null;
  const editable = mode !== 'readonly';
  const choices = mode === 'full' && product?.variants?.length > 1;
  const sample = product?.isSample;

  return (
    <li className={cx('ck-line', `ck-line--${mode}`, line.issue && 'has-issue')}>
      {href ? <a className="ck-line__media" href={href} tabIndex={-1} aria-hidden="true"><Thumb product={product} /></a> : <span className="ck-line__media"><Thumb product={product} /></span>}

      <div className="ck-line__info">
        {mode === 'full' && product?.brand && <p className="ck-line__brand">{product.brand}</p>}
        <p className="ck-line__name">{href ? <a href={href}>{name}</a> : name}</p>
        {(line.label || line.option) && !choices && <p className="ck-line__option">{line.label || line.option}</p>}
        {line.unitPrice !== null && (
          <p className="ck-line__unit">{formatPrice(line.unitPrice, 'LKR')} each{sample && <span className="ck-sample"> · Sample price</span>}</p>
        )}
        {mode === 'readonly' && <p className="ck-line__qty">Quantity {line.quantity}</p>}
        {line.issue && <p className="ck-line__issue"><CircleAlert size={14} aria-hidden="true" />{line.issue}</p>}
      </div>

      {editable && (
        <div className="ck-line__controls">
          {choices && (
            <Select id={`${idPrefix}-${line.key}-option`} className="ck-line__variant" label="Option" value={line.variant?.id || ''} placeholder="Choose an option"
              options={product.variants.map(variant => ({
                value: variant.id,
                label: `${variantLabel(product, variant) || variant.sku}${resolveCartLine({ productId: line.productId, variantId: variant.id, quantity: 1 }).eligible ? '' : ' (unavailable)'}`,
                disabled: !resolveCartLine({ productId: line.productId, variantId: variant.id, quantity: 1 }).eligible,
              }))}
              onChange={event => changeCartLineVariant(line, event.target.value)} />
          )}
          <QuantitySelector id={`${idPrefix}-${line.key}-qty`} name={name} value={line.quantity} max={Math.max(line.limit, line.quantity)}
            disabled={!line.eligible} className={mode === 'compact' ? 'pd-quantity--compact' : undefined}
            onChange={quantity => useCartStore.getState().updateQuantity(line.key, quantity)} />
          <button type="button" className="ck-remove" onClick={() => removeCartLine(line)}>
            <X size={16} aria-hidden="true" /><span className={mode === 'compact' ? 'zd-visually-hidden' : undefined}>Remove</span>
            <span className="zd-visually-hidden"> {name}{line.label ? `, ${line.label}` : ''}</span>
          </button>
        </div>
      )}

      <p className="ck-line__total">
        <span className="zd-visually-hidden">Line total: </span>
        {line.total === null ? <span className="ck-muted">{line.eligible || loading ? '—' : 'Unavailable'}</span> : formatPrice(line.total, 'LKR')}
      </p>
    </li>
  );
}
