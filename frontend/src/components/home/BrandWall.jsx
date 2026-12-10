import { Container } from '../ui/index.js';
import { getBrands } from '../../services/brandService.js';
import { useSiteStore } from '../../store/siteStore.js';
import { HomeSection, SectionHead } from './shared.jsx';

/** Typographic brand index (names as text, never trademark logos) in a ruled grid. */
export default function BrandWall({ id, tone, eyebrow, title, limit, link }) {
  const brands = getBrands({ limit });
  const isSample = useSiteStore(state => state.isSample);
  if (!brands.length) return null;
  return (
    <HomeSection id={id} tone={tone} className="hp-brands">
      <Container>
        <SectionHead id={id} eyebrow={eyebrow} title={title} link={link}
          text={isSample ? 'Sample list. The brands ZEEDAT carries will be confirmed with the catalogue.' : undefined} />
        <ul className="hp-brands__grid">
          {brands.map(brand => <li key={brand.slug}><a href={brand.href}>{brand.name}</a></li>)}
        </ul>
      </Container>
    </HomeSection>
  );
}
