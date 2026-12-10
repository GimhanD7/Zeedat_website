import { ProductCard } from '../ui/index.js';

/** A titled row of product cards (related, accessories, recently viewed). Renders nothing when empty. */
export default function ProductRail({ id, eyebrow, title, products, action }) {
  if (!products.length) return null;
  return (
    <section className="pd-rail" aria-labelledby={id}>
      <div className="pd-rail__head">
        <div>
          {eyebrow && <p className="zd-eyebrow">{eyebrow}</p>}
          <h2 className="pd-rail__title" id={id}>{title}</h2>
        </div>
        {action}
      </div>
      <ul className="pd-rail__list">
        {products.map(product => <li key={product.id}><ProductCard product={product} sizes="(min-width: 1024px) 22vw, (min-width: 768px) 30vw, 70vw" /></li>)}
      </ul>
    </section>
  );
}
