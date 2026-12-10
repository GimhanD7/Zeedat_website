import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Container, IconButton, ProductCard } from '../ui/index.js';
import { getProductsByIds } from '../../services/productService.js';
import { HomeSection, SectionHead } from './shared.jsx';

/**
 * Horizontal, scroll-snapping product row. Works by touch, trackpad, keyboard
 * (each card's link is focusable and scrolls into view) and the arrow buttons,
 * which page by one visible width and disable themselves at either end.
 */
export default function ProductRail({ id, tone, eyebrow, title, products, link }) {
  const items = getProductsByIds(products);
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const node = track.current;
    if (!node) return;
    const max = node.scrollWidth - node.clientWidth;
    setEdges({ start: node.scrollLeft <= 2, end: node.scrollLeft >= max - 2 });
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  function page(direction) {
    const node = track.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    node.scrollBy({ left: direction * node.clientWidth * 0.85, behavior: reduce ? 'instant' : 'smooth' });
  }

  if (!items.length) return null;
  const scrollable = !(edges.start && edges.end);
  return (
    <HomeSection id={id} tone={tone} className="hp-rail">
      <Container>
        <div className="hp-rail__head">
          <SectionHead id={id} eyebrow={eyebrow} title={title} link={link} />
          {scrollable && (
            <div className="hp-rail__controls">
              <IconButton outline label={`Previous ${title.toLowerCase()}`} icon={<ChevronLeft size={20} />} onClick={() => page(-1)} disabled={edges.start} />
              <IconButton outline label={`Next ${title.toLowerCase()}`} icon={<ChevronRight size={20} />} onClick={() => page(1)} disabled={edges.end} />
            </div>
          )}
        </div>
      </Container>
      <div className="hp-rail__viewport">
        <ul className="hp-rail__track" ref={track} onScroll={measure}>
          {items.map(product => (
            <li key={product.id} className="hp-rail__item">
              <ProductCard product={product} sizes="(min-width: 1024px) 20vw, 60vw" />
            </li>
          ))}
        </ul>
      </div>
    </HomeSection>
  );
}
