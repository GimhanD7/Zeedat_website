import { useRef, useState } from 'react';
import { Container, ProductCard, ResponsiveImage } from '../ui/index.js';
import { getProductsByIds } from '../../services/productService.js';
import { ArrowLink, HomeSection, SectionHead } from './shared.jsx';

/**
 * Dark collection band with ARIA tabs (automatic activation): Left/Right
 * move between tabs, Home/End jump to the first/last, Tab enters the panel.
 */
export default function CollectionTabs({ id, tone = 'dark', eyebrow, title, tabs: collections }) {
  const tabs = collections.map((tab, index) => ({ ...tab, id: String(index + 1) }));
  const [selected, setSelected] = useState(tabs[0]?.id);
  const buttons = useRef([]);

  function onKeyDown(event, index) {
    const last = tabs.length - 1;
    const next = { ArrowRight: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setSelected(tabs[next].id);
    buttons.current[next]?.focus();
  }

  return (
    <HomeSection id={id} tone={tone} className="hp-tabs">
      <Container>
        <div className="hp-tabs__head">
          <SectionHead id={id} eyebrow={eyebrow} title={title} />
          <div className="hp-tabs__list" role="tablist" aria-labelledby={`${id}-title`}>
            {tabs.map((tab, index) => (
              <button key={tab.id} ref={node => { buttons.current[index] = node; }} type="button" role="tab"
                id={`${id}-tab-${tab.id}`} aria-controls={`${id}-panel-${tab.id}`} aria-selected={tab.id === selected}
                tabIndex={tab.id === selected ? 0 : -1} className="hp-tabs__tab"
                onClick={() => setSelected(tab.id)} onKeyDown={event => onKeyDown(event, index)}>
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        {tabs.map(tab => (
          <div key={tab.id} role="tabpanel" id={`${id}-panel-${tab.id}`} aria-labelledby={`${id}-tab-${tab.id}`}
            hidden={tab.id !== selected} className="hp-tabs__panel">
            <div className="hp-tabs__feature">
              <div className="hp-tabs__plate">
                <ResponsiveImage src={tab.image.src} alt={tab.image.alt} sizes="(min-width: 1024px) 40vw, 100vw" />
              </div>
              <div className="hp-tabs__copy">
                <h3 className="zd-h3">{tab.title}</h3>
                {tab.text && <p className="zd-lead">{tab.text}</p>}
                <ArrowLink cta={tab.link} />
              </div>
            </div>
            <div className="hp-tabs__products">
              {getProductsByIds(tab.products).map(product => <ProductCard key={product.id} product={product} sizes="(min-width: 1024px) 22vw, 50vw" />)}
            </div>
          </div>
        ))}
      </Container>
    </HomeSection>
  );
}
