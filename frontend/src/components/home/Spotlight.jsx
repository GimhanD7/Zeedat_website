import { Container, ProductCard, ResponsiveImage } from '../ui/index.js';
import { findSubcategory } from '../../config/navigation.js';
import { getProductsByIds } from '../../services/productService.js';
import { categoryHref } from '../../utils/routes.js';
import { ArrowLink, HomeSection, SectionHead } from './shared.jsx';

/**
 * A black campaign panel (image + "shop by need" shortcuts) beside a 2×2
 * product group. Used for Trending smartphones.
 */
export default function Spotlight({ id, tone, eyebrow, title, spotlight, products }) {
  const items = getProductsByIds(products).slice(0, 4);
  const shortcuts = spotlight.shortcuts
    .map(item => ({ ...item, sub: findSubcategory(item.department, item.sub) }))
    .filter(item => item.sub);
  return (
    <HomeSection id={id} tone={tone} className="hp-spotlight">
      <Container>
        <SectionHead id={id} eyebrow={eyebrow} title={title} />
        <div className="hp-spotlight__layout">
          <div className="hp-spotlight__panel zd-tone-dark">
            <ResponsiveImage src={spotlight.image.src} alt={spotlight.image.alt} sizes="(min-width: 1024px) 40vw, 100vw" className="hp-spotlight__image" />
            <div className="hp-spotlight__copy">
              <h3 className="zd-h3">{spotlight.title}</h3>
              {spotlight.text && <p className="hp-spotlight__text">{spotlight.text}</p>}
              <ul className="hp-chips" aria-label="Shop smartphones by need">
                {shortcuts.map(item => <li key={item.sub.slug}><a className="hp-chip" href={categoryHref(item.department, item.sub.slug)}>{item.sub.label}</a></li>)}
              </ul>
              <ArrowLink cta={spotlight.link} />
            </div>
          </div>
          <div className="hp-spotlight__products">
            {items.map(product => <ProductCard key={product.id} product={product} sizes="(min-width: 1024px) 22vw, 50vw" />)}
          </div>
        </div>
      </Container>
    </HomeSection>
  );
}
