import { ArrowRight } from 'lucide-react';
import { Container, ImagePlaceholder, Price, ResponsiveImage } from '../ui/index.js';
import { findCategory } from '../../config/navigation.js';
import { getProductsByIds } from '../../services/productService.js';
import { categoryHref } from '../../utils/routes.js';
import { ArrowLink, HomeSection, SectionHead } from './shared.jsx';

/**
 * Editorial accessories spread: one large image plate, numbered sub-category
 * shortcuts and a compact product list (rows, not cards).
 */
export default function AccessoriesCollection({ id, tone, eyebrow, title, image, shortcuts, products, link }) {
  const department = findCategory('mobile-accessories');
  const links = department.groups.flatMap(group => group.links);
  const shortcutLinks = shortcuts.map(slug => links.find(item => item.slug === slug)).filter(Boolean);
  const items = getProductsByIds(products);

  return (
    <HomeSection id={id} tone={tone} className="hp-accessories">
      <Container>
        <div className="hp-accessories__layout">
          <div className="hp-accessories__plate">
            <ResponsiveImage src={image.src} alt={image.alt} sizes="(min-width: 1024px) 45vw, 100vw" />
          </div>
          <div className="hp-accessories__content">
            <SectionHead id={id} eyebrow={eyebrow} title={title} align="stack" />
            <ul className="hp-chips hp-accessories__shortcuts" aria-label={`Popular ${department.label.toLowerCase()} categories`}>
              {shortcutLinks.map(item => <li key={item.slug}><a className="hp-chip" href={categoryHref(department.slug, item.slug)}>{item.label}</a></li>)}
            </ul>
            <ul className="hp-list">
              {items.map(product => (
                <li key={product.id} className="hp-list__item">
                  <div className="hp-list__thumb">
                    {product.image
                      ? <ResponsiveImage src={product.image} alt="" sizes="80px" />
                      : <ImagePlaceholder decorative label="Image to come" />}
                  </div>
                  <div className="hp-list__body">
                    <a className="hp-list__name" href={product.href}>{product.name}</a>
                    <Price amount={product.price} compareAt={product.compareAt} currency={product.currency} note={product.isSample && product.price !== null ? 'Sample price' : undefined} />
                  </div>
                  <ArrowRight className="hp-list__arrow" size={18} aria-hidden="true" />
                </li>
              ))}
            </ul>
            <ArrowLink cta={link} />
          </div>
        </div>
      </Container>
    </HomeSection>
  );
}
