import { forwardRef } from 'react';
import { Heart, MessageCircle, ShoppingBag, Zap } from 'lucide-react';
import { Badge, Button, Price } from '../ui/index.js';
import { StockStatus } from '../catalogue/CatalogueCard.jsx';
import { formatPrice, isDiscounted } from '../../utils/formatPrice.js';
import { brandHref, categoryHref, infoHref } from '../../utils/routes.js';
import { PURCHASE_POLICIES } from '../../config/productDetail.js';
import { MAX_LINE_QUANTITY } from '../../store/cartStore.js';
import QuantitySelector from './QuantitySelector.jsx';
import VariantSelector from './VariantSelector.jsx';

/**
 * Title, price, stock, variant choice and purchase actions. Every value shown
 * belongs to the selected variant; purchase actions are disabled (with the
 * reason) when that variant cannot be ordered. The ref marks the action row
 * so the page can show the sticky bar once it scrolls away.
 */
const PurchasePanel = forwardRef(function PurchasePanel({
  product, variant, selection, onSelect, quantity, onQuantity, orderable, onAdd, onBuyNow,
  wishlisted, onWishlist, compared, onCompare, whatsappHref, onShowSection,
}, actionsRef) {
  const sale = isDiscounted(variant.price, variant.compareAt);
  const saving = sale ? formatPrice(variant.compareAt - variant.price, variant.currency) : null;
  const reason = typeof variant.price !== 'number' ? 'The price for this option is to be confirmed, so it can’t be ordered yet.'
    : variant.availability === 'out-of-stock' ? (product.variants.length > 1 ? 'This option is out of stock. Choose another option above, or ask us about it.' : 'This product is out of stock.') : null;

  return (
    <div className="pd-summary">
      <p className="pd-summary__meta zd-caption">
        {product.brand && <a href={brandHref(product.brandSlug)}>{product.brand}</a>}
        <a href={categoryHref(product.categorySlug)}>{product.category}</a>
      </p>
      <h1 className="pd-summary__title" id="product-title" tabIndex={-1}>{product.name}</h1>
      <p className="pd-summary__sku">SKU <span>{variant.sku}</span></p>

      <div className="pd-summary__status" aria-live="polite" aria-atomic="true">
        <div className="pd-summary__price">
          <Price amount={variant.price} compareAt={variant.compareAt} currency={variant.currency} className="pd-price"
            note={product.isSample && variant.price !== null ? 'Sample price' : undefined} />
          {saving && <Badge variant="promo">Save {saving}</Badge>}
        </div>
        <StockStatus value={variant.availability} className="pd-summary__stock" />
      </div>

      <VariantSelector product={product} selection={selection} onChange={onSelect} idPrefix="pd" />

      <div className="pd-buy" ref={actionsRef}>
        <QuantitySelector id="pd-quantity" value={quantity} max={MAX_LINE_QUANTITY} onChange={onQuantity} disabled={!orderable} />
        <div className="pd-buy__actions">
          <Button size="lg" className="pd-buy__add" disabled={!orderable} onClick={onAdd} iconStart={<ShoppingBag size={18} aria-hidden="true" />}>Add to cart</Button>
          <Button size="lg" variant="secondary" disabled={!orderable} onClick={onBuyNow} iconStart={<Zap size={18} aria-hidden="true" />}>Buy now</Button>
          <Button size="lg" variant="outline" className="pd-buy__wishlist" aria-pressed={wishlisted} onClick={onWishlist}
            iconStart={<Heart size={18} fill={wishlisted ? 'currentColor' : 'none'} aria-hidden="true" />}>
            {wishlisted ? 'Saved' : 'Save'}<span className="zd-visually-hidden"> to wishlist</span>
          </Button>
        </div>
        {reason && <p className="pd-buy__reason" role="note">{reason}</p>}
        <label className="ct-compare pd-buy__compare">
          <input type="checkbox" checked={compared} onChange={onCompare} />
          <span>Compare with similar {product.category.toLowerCase()}</span>
        </label>
      </div>

      <div className="pd-inquiry">
        {whatsappHref
          ? <Button variant="ghost" href={whatsappHref} target="_blank" rel="noopener noreferrer" iconStart={<MessageCircle size={18} aria-hidden="true" />}>
              Ask about this product on WhatsApp<span className="zd-visually-hidden"> (opens WhatsApp)</span>
            </Button>
          : <p className="pd-inquiry__pending"><MessageCircle size={18} aria-hidden="true" /><span>WhatsApp product inquiries: contact number to be confirmed.</span></p>}
      </div>

      <dl className="pd-assurances">
        <div>
          <dt>Delivery</dt>
          <dd>{PURCHASE_POLICIES.delivery || 'To be confirmed'} <button type="button" className="zd-link" onClick={() => onShowSection('product-delivery')}>Details</button></dd>
        </div>
        <div>
          <dt>Warranty</dt>
          <dd>{product.warranty || PURCHASE_POLICIES.warranty || 'To be confirmed'} <button type="button" className="zd-link" onClick={() => onShowSection('product-warranty')}>Details</button></dd>
        </div>
        <div>
          <dt>Policies</dt>
          <dd><a className="zd-link" href={infoHref(PURCHASE_POLICIES.returnsInfoSlug)}>Returns</a> and <a className="zd-link" href={infoHref(PURCHASE_POLICIES.warrantyInfoSlug)}>warranty</a></dd>
        </div>
      </dl>
    </div>
  );
});

export default PurchasePanel;
