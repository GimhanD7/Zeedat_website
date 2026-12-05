import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, Wrench } from 'lucide-react';
import { navCategories } from '../../config/navigation.js';
import { sampleBrands } from '../../mocks/brands.js';
import { brandHref, brandsHref, categoryHref, repairsHref } from '../../utils/routes.js';
import useHashChange from '../../hooks/useHashChange.js';

const OPEN_DELAY = 120;
const CLOSE_DELAY = 250;

const menus = [
  ...navCategories.map(category => ({ id: category.slug, label: category.label, category })),
  { id: 'brands', label: 'Brands' },
];

function CategoryPanel({ category, onFollow }) {
  return (
    <div className="zd-mega__layout">
      <div className="zd-mega__main">
        <div className="zd-mega__head">
          <h2 className="zd-mega__title">{category.label}</h2>
          <a className="zd-mega__all" href={categoryHref(category.slug)} onClick={onFollow}>Shop all {category.label.toLowerCase()} <ArrowRight size={16} aria-hidden="true" /></a>
        </div>
        <div className="zd-mega__groups">
          {category.groups.map(group => (
            <section key={group.title} className="zd-mega__group" aria-labelledby={`mega-${category.slug}-${group.title}`}>
              <h3 className="zd-mega__group-title" id={`mega-${category.slug}-${group.title}`}>{group.title}</h3>
              <ul>
                {group.links.map(link => <li key={link.slug}><a href={categoryHref(category.slug, link.slug)} onClick={onFollow}>{link.label}</a></li>)}
              </ul>
            </section>
          ))}
        </div>
      </div>
      <a className="zd-mega__feature zd-tone-dark" href={categoryHref(category.slug)} onClick={onFollow} aria-label={`${category.feature.title} Shop ${category.label}`}>
        <img src={category.feature.image} alt="" loading="lazy" width="560" height="420" style={{ objectPosition: category.feature.position }} />
        <span className="zd-mega__feature-copy">
          <span className="zd-eyebrow zd-accent">{category.feature.eyebrow}</span>
          <span className="zd-mega__feature-title">{category.feature.title}</span>
          <span className="zd-mega__feature-cta">Explore <ArrowRight size={16} aria-hidden="true" /></span>
        </span>
      </a>
    </div>
  );
}

function BrandsPanel({ onFollow }) {
  return (
    <div className="zd-mega__main">
      <div className="zd-mega__head">
        <h2 className="zd-mega__title">Brands</h2>
        <a className="zd-mega__all" href={brandsHref()} onClick={onFollow}>View all brands <ArrowRight size={16} aria-hidden="true" /></a>
      </div>
      <ul className="zd-mega__brands">
        {sampleBrands.map(brand => <li key={brand.slug}><a href={brandHref(brand.slug)} onClick={onFollow}>{brand.name}</a></li>)}
      </ul>
      <p className="zd-caption zd-mega__note">Preview list. Brands will be confirmed with the catalogue.</p>
    </div>
  );
}

/**
 * Desktop department navigation (>= 1024px). Each department is a disclosure
 * button that controls a full-width panel: hover with intent delay, click or
 * keyboard (Enter/Space toggle, ArrowDown enters the panel, Left/Right move
 * between departments, Escape closes and returns focus).
 */
export default function MegaMenu() {
  const [openId, setOpenId] = useState(null);
  const navRef = useRef(null);
  const triggerRefs = useRef({});
  const openTimer = useRef(0);
  const closeTimer = useRef(0);
  const hoverOpenedAt = useRef(0);

  const clearTimers = () => { clearTimeout(openTimer.current); clearTimeout(closeTimer.current); };
  const close = useCallback(() => { clearTimers(); setOpenId(null); }, []);
  useHashChange(close);
  useEffect(() => clearTimers, []);

  function hoverOpen(id) {
    clearTimers();
    if (openId) { setOpenId(id); return; }
    openTimer.current = setTimeout(() => { hoverOpenedAt.current = Date.now(); setOpenId(id); }, OPEN_DELAY);
  }

  function scheduleClose() {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setOpenId(null), CLOSE_DELAY);
  }

  function toggle(id) {
    clearTimers();
    // A click straight after a hover-open should keep the panel open, not toggle it shut.
    if (openId === id && Date.now() - hoverOpenedAt.current > 400) setOpenId(null);
    else setOpenId(id);
  }

  function focusFirstLink(id) {
    requestAnimationFrame(() => document.getElementById(`mega-panel-${id}`)?.querySelector('a')?.focus());
  }

  function onTriggerKeyDown(event, id, position) {
    const ids = menus.map(menu => menu.id);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpenId(id);
      focusFirstLink(id);
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = ids[(position + (event.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
      triggerRefs.current[next]?.focus();
      if (openId) setOpenId(next);
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && openId) {
      event.preventDefault();
      const id = openId;
      close();
      triggerRefs.current[id]?.focus();
    }
  }

  function onBlur(event) {
    if (openId && !navRef.current?.contains(event.relatedTarget)) close();
  }

  return (
    <nav ref={navRef} className="zd-mega" aria-label="Departments" onKeyDown={onKeyDown} onBlur={onBlur} onMouseLeave={scheduleClose} onMouseEnter={() => clearTimeout(closeTimer.current)}>
      <div className="zd-container">
        <ul className="zd-mega__bar">
          {menus.map((menu, position) => (
            <li key={menu.id} onMouseEnter={() => hoverOpen(menu.id)}>
              <button
                ref={node => { triggerRefs.current[menu.id] = node; }}
                type="button" className="zd-mega__trigger" aria-expanded={openId === menu.id} aria-controls={`mega-panel-${menu.id}`}
                onClick={() => toggle(menu.id)} onKeyDown={event => onTriggerKeyDown(event, menu.id, position)}
              >
                {menu.label}<ChevronDown size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
          <li className="zd-mega__bar-end" onMouseEnter={scheduleClose}>
            <a className="zd-mega__link" href={repairsHref()}><Wrench size={16} aria-hidden="true" /> Repair services</a>
          </li>
        </ul>
      </div>
      {menus.map(menu => (
        <div key={menu.id} id={`mega-panel-${menu.id}`} className="zd-mega__panel zd-tone-light" hidden={openId !== menu.id} onMouseEnter={() => clearTimeout(closeTimer.current)}>
          <div className="zd-container">
            {menu.category ? <CategoryPanel category={menu.category} onFollow={close} /> : <BrandsPanel onFollow={close} />}
          </div>
        </div>
      ))}
      {openId && <div className="zd-mega__scrim" aria-hidden="true" onClick={close} onMouseEnter={scheduleClose} />}
    </nav>
  );
}
