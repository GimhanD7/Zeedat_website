import { Heart, Plus, Repeat2, X } from 'lucide-react';
import { Button, Price } from '../ui/index.js';
import { MAX_COMPARE } from '../../config/compare.js';
import { cx } from '../../utils/cx.js';
import { StockStatus } from '../catalogue/CatalogueCard.jsx';
import { addProductToCart, toggleWishlist, useWishlisted } from '../catalogue/productActions.js';
import CompareThumb from './CompareThumb.jsx';

/** One cell value: text, "To be confirmed" (null) or "Not listed" (row does not apply). */
function Value({ row, value, product }) {
  if (row.kind === 'price') {
    return (
      <div className="cw-price">
        {value.from && value.amount !== null && <span className="cw-price__from">From</span>}
        <Price amount={value.amount} compareAt={value.compareAt} currency={value.currency} note={product.isSample && value.amount !== null ? 'Sample price' : undefined} />
      </div>
    );
  }
  if (row.kind === 'availability') return value ? <StockStatus value={value} /> : <span className="cw-muted">To be confirmed</span>;
  if (value === undefined) return <span className="cw-muted">Not listed</span>;
  if (value === null) return <span className="cw-muted">To be confirmed</span>;
  return value;
}

function SaveButton({ product }) {
  const saved = useWishlisted(product.id);
  return (
    <Button size="sm" variant="ghost" aria-pressed={saved} onClick={() => toggleWishlist(product)}
      iconStart={<Heart size={16} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />}>
      {saved ? 'Saved' : 'Save'}<span className="zd-visually-hidden"> {product.name} to wishlist</span>
    </Button>
  );
}

/**
 * Side-by-side table: one column per product (in selection order), rows
 * grouped as in the category specification template. Rows whose values
 * differ are marked (visually and with hidden text) when `highlight` is on.
 * Columns are keyed by position so Replace keeps focus in the same column.
 */
export default function CompareTable({ products, groups, highlight, onRemove, onReplace, onAdd, captionId, caption }) {
  const openSlot = products.length < MAX_COMPARE;
  const columns = products.length + 1 + (openSlot ? 1 : 0);

  return (
    <div className={cx('cw-table', highlight && 'cw-table--highlight')} role="region" aria-labelledby={captionId} tabIndex={0}
      style={{ '--cw-columns': products.length + (openSlot ? 1 : 0) }}>
      <table>
        <caption id={captionId} className="zd-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <td className="cw-table__corner" />
            {products.map((product, index) => (
              <th key={index} scope="col" className="cw-col">
                <div className="cw-col__head">
                  <a className="cw-col__media" href={product.detailHref} tabIndex={-1} aria-hidden="true"><span className="cw-thumb cw-thumb--lg"><CompareThumb product={product} sizes="96px" /></span></a>
                  {product.brand && <span className="cw-col__brand">{product.brand}</span>}
                  <a className="cw-col__name" href={product.detailHref}>{product.name}</a>
                  <div className="cw-col__tools">
                    <button type="button" className="cw-tool" onClick={() => onReplace(product)}>
                      <Repeat2 size={16} aria-hidden="true" />Replace<span className="zd-visually-hidden"> {product.name}</span>
                    </button>
                    <button type="button" className="cw-tool" onClick={() => onRemove(product)}>
                      <X size={16} aria-hidden="true" />Remove<span className="zd-visually-hidden"> {product.name}</span>
                    </button>
                  </div>
                </div>
              </th>
            ))}
            {openSlot && (
              <td className="cw-col cw-col--slot">
                <button type="button" className="cw-slot" onClick={onAdd}>
                  <Plus size={20} aria-hidden="true" />
                  <span>Add a product</span>
                  <span className="cw-slot__hint">{MAX_COMPARE - products.length} of {MAX_COMPARE} places free</span>
                </button>
              </td>
            )}
          </tr>
        </thead>
        {groups.map(group => (
          <tbody key={group.title}>
            <tr className="cw-group">
              <th scope="colgroup" colSpan={columns}><span>{group.title}</span></th>
            </tr>
            {group.rows.map(row => {
              const marked = highlight && row.differs;
              return (
                <tr key={row.id} className={cx(marked && 'is-different')}>
                  <th scope="row">
                    {row.label}
                    {marked && <span className="cw-diff-tag">Differs</span>}
                  </th>
                  {products.map((product, index) => (
                    <td key={index}><Value row={row} value={row.values[index]} product={product} /></td>
                  ))}
                  {openSlot && <td className="cw-col--slot" />}
                </tr>
              );
            })}
          </tbody>
        ))}
        <tbody>
          <tr className="cw-actions">
            <th scope="row"><span className="zd-visually-hidden">Actions</span></th>
            {products.map((product, index) => (
              <td key={index}>
                <div className="cw-actions__stack">
                  {product.quickAdd && <Button size="sm" onClick={() => addProductToCart(product)}>Add to cart<span className="zd-visually-hidden">: {product.name}</span></Button>}
                  {!product.quickAdd && product.purchasable && <Button size="sm" variant="outline" href={product.detailHref}>Choose options<span className="zd-visually-hidden">: {product.name}</span></Button>}
                  {!product.purchasable && <Button size="sm" variant="outline" href={product.detailHref}>View product<span className="zd-visually-hidden">: {product.name}</span></Button>}
                  <SaveButton product={product} />
                </div>
              </td>
            ))}
            {openSlot && <td className="cw-col--slot" />}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
