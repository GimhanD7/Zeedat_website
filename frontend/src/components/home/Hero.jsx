import { ArrowRight } from 'lucide-react';
import { Button, Container, DiagonalAccent, Eyebrow, ResponsiveImage, Text } from '../ui/index.js';
import { navCategories } from '../../config/navigation.js';
import { categoryHref, hrefFor } from '../../utils/routes.js';
import { indexNumber, withAccent } from './shared.jsx';

/**
 * Editorial campaign opener (dark). The image bleeds off the right edge on
 * wide screens; a numbered department index anchors the bottom of the band.
 * The page's only <h1> lives here.
 */
export default function Hero({ eyebrow, title, accent, text, primary, secondary, image, indexLabel = 'Departments' }) {
  return (
    <section className="hp-hero zd-tone-dark" aria-labelledby="home-title">
      <div className="hp-hero__media">
        <ResponsiveImage src={image.src} alt={image.alt} priority sizes="(min-width: 1024px) 62vw, 100vw" />
      </div>
      <DiagonalAccent className="hp-hero__slash" animated />
      <Container className="hp-hero__inner">
        <div className="hp-hero__copy">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h1 className="hp-hero__title zd-display" id="home-title">{withAccent(title, accent)}</h1>
          <Text variant="lead" className="hp-hero__text">{text}</Text>
          <div className="hp-hero__actions">
            <Button href={hrefFor(primary.link)} size="lg" iconEnd={<ArrowRight size={18} aria-hidden="true" />}>{primary.label}</Button>
            {secondary && <Button href={hrefFor(secondary.link)} size="lg" variant="outline">{secondary.label}</Button>}
          </div>
          {image.caption && <p className="hp-hero__caption zd-caption">{image.caption}</p>}
        </div>
        <nav className="hp-hero__index" aria-label={indexLabel}>
          <ol>
            {navCategories.map((category, index) => (
              <li key={category.slug}>
                <a href={categoryHref(category.slug)}>
                  <span className="hp-hero__index-number" aria-hidden="true">{indexNumber(index + 1)}</span>
                  <span>{category.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </Container>
    </section>
  );
}
