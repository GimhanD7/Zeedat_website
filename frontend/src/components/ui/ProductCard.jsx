import { Badge } from './Badge.jsx';
import { Price } from './Price.jsx';

/**
 * Catalogue card. The title link stretches over the whole card, so there is a
 * single tab stop per product; `action` (e.g. an icon button) sits above it.
 * Badges sit over imagery: use filled variants (neutral, dark, accent, promo), not outline.
 * Expects: { name, href, image, alt, category?, brand?, price?, compareAt?, currency?, badges? }.
 */
export function ProductCard({ product, action, headingLevel = 3, imageLoading = 'lazy' }) {
  const Heading = `h${headingLevel}`;
  const { name, href, image, alt = '', category, brand, price = null, compareAt = null, currency = null, badges = [] } = product;
  return (
    <article className="zd-product-card">
      <div className="zd-product-card__media">
        {badges.length > 0 && <div className="zd-product-card__badges">
          {badges.map(badge => <Badge key={badge.label} variant={badge.variant || 'neutral'}>{badge.label}</Badge>)}
        </div>}
        {image && <img src={image} alt={alt} loading={imageLoading} decoding="async" width="480" height="600" />}
      </div>
      <div className="zd-product-card__body">
        {(brand || category) && <p className="zd-product-card__meta zd-caption">
          <span>{brand || category}</span>{brand && category && <span>{category}</span>}
        </p>}
        <Heading className="zd-product-card__title"><a href={href}>{name}</a></Heading>
        <div className="zd-product-card__footer">
          <Price amount={price} compareAt={compareAt} currency={currency} />
          {action && <div className="zd-product-card__action">{action}</div>}
        </div>
      </div>
    </article>
  );
}
