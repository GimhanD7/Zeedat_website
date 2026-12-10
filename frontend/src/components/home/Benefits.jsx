import { Layers, ShieldCheck, Truck, Wrench } from 'lucide-react';
import { Container } from '../ui/index.js';
import { hrefFor } from '../../utils/routes.js';
import { HomeSection } from './shared.jsx';

const icons = { layers: Layers, wrench: Wrench, truck: Truck, shield: ShieldCheck };

/** Store benefits strip. Items flagged `pending` are shown as "to be confirmed", never as promises. */
export default function Benefits({ id, tone, title, items }) {
  return (
    <HomeSection id={id} tone={tone} className="hp-benefits zd-section--compact">
      <Container>
        <h2 className="zd-visually-hidden" id={`${id}-title`}>{title}</h2>
        <ul className="hp-benefits__list">
          {items.map(item => {
            const Icon = icons[item.icon] || Layers;
            return (
              <li key={item.title} className="hp-benefits__item">
                <Icon size={24} aria-hidden="true" className="hp-benefits__icon" />
                <div>
                  <h3 className="hp-benefits__title">
                    {item.link ? <a href={hrefFor(item.link)}>{item.title}</a> : item.title}
                  </h3>
                  <p className="hp-benefits__text">{item.text}</p>
                  {item.pending && <span className="hp-pending">To be confirmed</span>}
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </HomeSection>
  );
}
