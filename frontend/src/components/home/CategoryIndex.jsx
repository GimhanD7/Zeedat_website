import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { Container, ImagePlaceholder, ResponsiveImage } from '../ui/index.js';
import { findCategory } from '../../config/navigation.js';
import { categoryHref } from '../../utils/routes.js';
import { HomeSection, SectionHead, indexNumber } from './shared.jsx';

/**
 * Shop by category as an editorial index rather than a card grid: large
 * numbered rows, with a sticky preview image (desktop) that follows hover and
 * keyboard focus. The preview is decorative; each row's link carries the name.
 */
export default function CategoryIndex({ id, tone, eyebrow, title, items }) {
  const rows = items.map(item => ({ ...item, category: findCategory(item.slug) })).filter(item => item.category);
  const [active, setActive] = useState(rows[0]?.slug);
  if (!rows.length) return null; // a new store without categories
  const current = rows.find(row => row.slug === active) || rows[0];

  return (
    <HomeSection id={id} tone={tone} className="hp-categories">
      <Container>
        <SectionHead id={id} eyebrow={eyebrow} title={title} />
        <div className="hp-categories__layout">
          <ol className="hp-categories__list">
            {rows.map((row, index) => (
              <li key={row.slug} className={row.slug === current?.slug ? 'is-active' : undefined}>
                <a href={categoryHref(row.slug)} onMouseEnter={() => setActive(row.slug)} onFocus={() => setActive(row.slug)}>
                  <span className="hp-categories__number" aria-hidden="true">{indexNumber(index + 1)}</span>
                  <span className="hp-categories__name">{row.category.label}</span>
                  <span className="hp-categories__groups">{row.category.groups.map(group => group.title).join(' · ')}</span>
                  <ArrowUpRight className="hp-categories__arrow" size={28} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ol>
          <div className="hp-categories__preview" aria-hidden="true">
            {current?.image
              ? <ResponsiveImage key={current.slug} src={current.image.src} alt="" sizes="(min-width: 1024px) 40vw, 1px" className="hp-categories__image" />
              : <ImagePlaceholder decorative label={`${current?.category.label} image to come`} />}
          </div>
        </div>
      </Container>
    </HomeSection>
  );
}
