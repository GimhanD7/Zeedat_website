import Icon from './Icon.jsx';
import { productHref } from '../utils/productRoute.js';

export default function ProductCard({ product }) {
  return (
    <article className="product-card">
      <a className={`product-image product-image--${product.id}`} href={productHref(product.id)} aria-label={`Explore ${product.name}`}>
        <span className="product-tag">{product.tag}</span>
        <img src={product.image} alt={product.alt} width="600" height="600" loading="lazy" />
        <span className="product-open" aria-hidden="true"><Icon name="plus" /></span>
      </a>
      <div className="product-meta"><span>{product.category}</span><span className="color-swatch" title={product.finish} /></div>
      <h3><a href={productHref(product.id)}>{product.name}</a></h3>
      <p className="product-note">Concept collection <a href={productHref(product.id)}>View details</a></p>
    </article>
  );
}
