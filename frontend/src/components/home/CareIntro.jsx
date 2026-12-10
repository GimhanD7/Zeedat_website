import { Wrench } from 'lucide-react';
import { Button, Container, Eyebrow } from '../ui/index.js';
import { hrefFor } from '../../utils/routes.js';
import { HomeSection } from './shared.jsx';

/**
 * ZEEDAT Care: a carbon type panel ("CARE" set large) beside the service
 * introduction. Service scope is listed only as "to be confirmed".
 */
export default function CareIntro({ id, tone, eyebrow, title, text, areas = [], link }) {
  return (
    <HomeSection id={id} tone={tone} className="hp-care">
      <Container className="hp-care__layout">
        <div className="hp-care__panel zd-tone-dark" aria-hidden="true">
          <span className="hp-care__word">Care</span>
          <Wrench size={40} className="hp-care__icon" />
        </div>
        <div className="hp-care__content">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="zd-h2" id={`${id}-title`}>{title}</h2>
          <p className="zd-lead">{text}</p>
          {areas.length > 0 && (
            <ul className="hp-care__areas">
              {areas.map(area => (
                <li key={area.title}>
                  <span className="hp-care__area">{area.title}</span>
                  <span className="hp-pending">{area.status}</span>
                </li>
              ))}
            </ul>
          )}
          {link && <Button href={hrefFor(link.link)} variant="secondary">{link.label}</Button>}
        </div>
      </Container>
    </HomeSection>
  );
}
