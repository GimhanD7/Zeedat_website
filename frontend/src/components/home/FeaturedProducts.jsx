import { Container, ProductCard } from '../ui/index.js';
import { getProductsByIds } from '../../services/productService.js';
import { HomeSection, SectionHead } from './shared.jsx';

/** Asymmetric feature: one large product beside a 2×2 group, not a uniform grid. */
export default function FeaturedProducts({ id, tone, eyebrow, title, text, products, link }) {
  const [lead, ...rest] = getProductsByIds(products);
  if (!lead) return null;
  return (
    <HomeSection id={id} tone={tone} className="hp-featured">
      <Container>
        <SectionHead id={id} eyebrow={eyebrow} title={title} text={text} link={link} />
        <div className="hp-featured__grid">
          <div className="hp-featured__lead">
            <ProductCard product={lead} size="lg" sizes="(min-width: 1024px) 45vw, 100vw" />
          </div>
          {rest.slice(0, 4).map(product => <ProductCard key={product.id} product={product} sizes="(min-width: 1024px) 22vw, 50vw" />)}
        </div>
      </Container>
    </HomeSection>
  );
}
