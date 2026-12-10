import { Breadcrumbs, Container, DiagonalAccent, Eyebrow } from '../ui/index.js';
import { categoryHref, shopHref } from '../../utils/routes.js';
import { cx } from '../../utils/cx.js';

const number = value => String(value).padStart(2, '0');

/** Numbered index of all categories (scrolls sideways on small screens). */
function CategoryNav({ categories, current }) {
  // Counts arrive with the first response; until then the index shows names only.
  const total = categories.every(item => typeof item.count === 'number') ? categories.reduce((sum, item) => sum + item.count, 0) : undefined;
  const items = [{ slug: null, label: 'All products', count: total, href: shopHref() }, ...categories.map(item => ({ ...item, href: categoryHref(item.slug) }))];
  return (
    <nav className="ct-catnav" aria-label="Shop by category">
      <ol>
        {items.map((item, index) => (
          <li key={item.slug || 'all'}>
            <a href={item.href} className={cx(item.slug === current && 'is-current')} aria-current={item.slug === current ? 'page' : undefined}>
              <span className="ct-catnav__number" aria-hidden="true">{number(index)}</span>
              <span className="ct-catnav__label">{item.label}</span>
              {typeof item.count === 'number' && <span className="ct-catnav__count">{item.count}<span className="zd-visually-hidden"> products</span></span>}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Dark campaign band: breadcrumbs, the page's <h1>, a short summary and the category index. */
export function CatalogueHeader({ meta, summary, categories, currentCategory }) {
  return (
    <section className="ct-header zd-tone-dark" aria-labelledby="page-title">
      <Container>
        <div className="ct-header__intro">
          <DiagonalAccent className="ct-header__slash" />
          <Breadcrumbs items={meta.crumbs} />
          <div className="ct-header__head">
            <Eyebrow className="zd-accent">{meta.eyebrow}</Eyebrow>
            <h1 className="ct-header__title" id="page-title" tabIndex={-1}>{meta.title}</h1>
            {summary && <p className="ct-header__summary">{summary}</p>}
          </div>
        </div>
        {categories?.length > 0 && <CategoryNav categories={categories} current={currentCategory} />}
      </Container>
    </section>
  );
}

/** Sub-category shortcuts for a category page ("All laptops", "Gaming laptops" ...). */
export function SubcategoryNav({ category, subcategories, currentSub, total }) {
  if (!subcategories?.length) return null;
  const items = [{ slug: null, label: `All ${category.label.toLowerCase()}`, count: total }, ...subcategories];
  return (
    <nav className="ct-subnav" aria-label={`${category.label} types`}>
      <ul>
        {items.map(item => {
          const current = (item.slug || null) === (currentSub || null);
          return (
            <li key={item.slug || 'all'}>
              <a href={categoryHref(category.slug, item.slug || undefined)} className={cx('ct-subnav__link', current && 'is-current')} aria-current={current ? 'page' : undefined}>
                {item.label}{item.count !== undefined && <span className="ct-subnav__count">{item.count}</span>}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
