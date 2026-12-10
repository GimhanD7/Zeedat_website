import { Badge } from './Badge.jsx';
import { Price } from './Price.jsx';
import { ImagePlaceholder } from './ImagePlaceholder.jsx';
import { ResponsiveImage } from './ResponsiveImage.jsx';

/**
 * Catalogue card. The title link stretches over the whole card, so there is a
 * single tab stop per product; `action` (e.g. an icon button) sits above it.
 * Badges sit over imagery: use filled variants (neutral, dark, accent, promo), not outline.
 * Expects: { name, href, image?, alt?, category?, brand?, price?, compareAt?, currency?, badges? }.
 * Without an image a labelled placeholder is shown, never a stock photo.
 */
export function ProductCard({ product, action, headingLevel = 3, imageLoading = 'lazy', sizes = '(min-width: 1024px) 25vw, 50vw', size }) {
  const Heading = `h${headingLevel}`;
  const { name, href, image, alt = '', category, brand, price = null, compareAt = null, currency = null, badges = [] } = product;
  return (
    <article className={`zd-product-card${size === 'lg' ? ' zd-product-card--lg' : ''}`}>
      <div className="zd-product-card__media">
        {badges.length > 0 && <div className="zd-product-card__badges">
          {badges.map(badge => <Badge key={badge.label} variant={badge.variant || 'neutral'}>{badge.label}</Badge>)}
        </div>}
        {image
          ? <ResponsiveImage src={image} alt={alt} sizes={sizes} priority={imageLoading === 'eager'} />
          : <ImagePlaceholder decorative label="Product image to come" />}
      </div>
      <div className="zd-product-card__body">
        {(brand || category) && <p className="zd-product-card__meta zd-caption">
          <span>{brand || category}</span>{brand && category && <span>{category}</span>}
        </p>}
        <Heading className="zd-product-card__title"><a href={href}>{name}</a></Heading>
        <div className="zd-product-card__footer">
          <Price amount={price} compareAt={compareAt} currency={currency} note={product.isSample && price !== null ? 'Sample price' : undefined} />
          {action && <div className="zd-product-card__action">{action}</div>}
        </div>
      </div>
    </article>
  );
}
