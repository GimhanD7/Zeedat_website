import { Tag } from 'lucide-react';
import { Button, Container, DiagonalAccent, ProductCard } from '../ui/index.js';
import { getProductsByIds } from '../../services/productService.js';
import { hrefFor } from '../../utils/routes.js';
import { HomeSection, SectionHead } from './shared.jsx';

/**
 * Offers band (black, single orange diagonal). Shows confirmed offers only:
 * with none configured it says so plainly instead of inventing discounts.
 */
export default function SpecialOffers({ id, tone = 'dark', eyebrow, title, offers = [], empty }) {
  const items = offers.flatMap(offer => getProductsByIds([offer.product], { badges: [{ label: offer.label || 'Offer', variant: 'promo' }] }));
  return (
    <HomeSection id={id} tone={tone} className="hp-offers">
      <DiagonalAccent className="hp-offers__slash" />
      <Container className="hp-offers__inner">
        <SectionHead id={id} eyebrow={eyebrow} title={title} />
        {items.length > 0 ? (
          <div className="hp-offers__grid">
            {items.map(product => <ProductCard key={product.id} product={product} sizes="(min-width: 1024px) 25vw, 50vw" />)}
          </div>
        ) : (
          <div className="hp-offers__empty">
            <Tag size={28} aria-hidden="true" />
            <div>
              <h3 className="zd-h4">{empty.title}</h3>
              <p>{empty.text}</p>
            </div>
            {empty.link && <Button href={hrefFor(empty.link.link)} variant="outline">{empty.link.label}</Button>}
          </div>
        )}
      </Container>
    </HomeSection>
  );
}
