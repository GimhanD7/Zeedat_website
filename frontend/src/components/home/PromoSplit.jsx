import { ArrowRight } from 'lucide-react';
import { Button, Container, DiagonalAccent, ResponsiveImage } from '../ui/index.js';
import { hrefFor } from '../../utils/routes.js';
import useReveal from '../../hooks/useReveal.js';

/**
 * Two unequal campaign panels: a yellow panel with product imagery blended
 * into it, and a black type-only panel cut by the Z diagonal.
 */
export default function PromoSplit({ id, panels }) {
  const ref = useReveal();
  return (
    <section ref={ref} id={id} className="hp-promos hp-section" aria-label="Campaigns">
      <Container className="hp-promos__grid">
        {panels.map((panel, index) => {
          const headingId = `${id}-${index}-title`;
          const dark = panel.style === 'black';
          return (
            <article key={headingId} className={`hp-promo hp-promo--${dark ? 'black zd-tone-dark' : 'yellow'}`} aria-labelledby={headingId}>
              <div className="hp-promo__copy">
                <p className="zd-eyebrow">{panel.eyebrow}</p>
                <h2 className="zd-h2 hp-promo__title" id={headingId}>{panel.title}</h2>
                {panel.text && <p className="hp-promo__text">{panel.text}</p>}
                <Button href={hrefFor(panel.link.link)} variant={dark ? 'primary' : 'secondary'} iconEnd={<ArrowRight size={18} aria-hidden="true" />}>
                  {panel.link.label}
                </Button>
              </div>
              {panel.image
                ? <ResponsiveImage src={panel.image.src} alt={panel.image.alt} sizes="(min-width: 1024px) 30vw, 70vw" className="hp-promo__image" />
                : <DiagonalAccent variant="solid" className="hp-promo__slash" />}
            </article>
          );
        })}
      </Container>
    </section>
  );
}
