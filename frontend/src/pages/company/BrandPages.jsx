import { useMemo, useState } from 'react';
import { useParams } from 'react-router';
import { Breadcrumbs, Button, Checkbox, Container, EmptyState, ErrorState, LoadingRegion, ProductCard, Skeleton, TextField } from '../../components/ui/index.js';
import { usePageTitle } from '../../components/account/AccountShell.jsx';
import { getBrandDirectory, groupBrands, loadBrand } from '../../services/brandService.js';
import useAsyncData from '../../hooks/useAsyncData.js';
import { useSiteStore } from '../../store/siteStore.js';
import { brandsHref, categoryHref, homeHref, shopHref } from '../../utils/routes.js';
import PlaceholderPage from '../PlaceholderPage.jsx';
import '../../styles/company.css';

const productsLabel = count => `${count} ${count === 1 ? 'product' : 'products'}`;

/** #/brands: every brand, A to Z, with a name filter. */
export function BrandDirectoryPage() {
  usePageTitle('Brand directory', 'brands');
  const { brands, isSample } = useSiteStore();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getBrandDirectory reads the same store
  const all = useMemo(getBrandDirectory, [brands]);
  const [query, setQuery] = useState('');
  const [listedOnly, setListedOnly] = useState(false);
  const wanted = query.trim().toLowerCase();
  const shown = all.filter(brand => brand.name.toLowerCase().includes(wanted) && (!listedOnly || brand.productCount > 0));

  return (
    <div className="co-page co-page--pad">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: homeHref() }, { label: 'Brands' }]} />
        <header className="co-head">
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>Brand directory</h1>
          {isSample && <p className="co-note">Sample list. It doesn’t confirm which brands ZEEDAT sells.</p>}
        </header>
        <div className="co-filter">
          <TextField id="brand-search" type="search" label="Find a brand" value={query} autoComplete="off" maxLength={40} onChange={event => setQuery(event.target.value)} />
          <Checkbox label="Only brands with listed products" checked={listedOnly} onChange={event => setListedOnly(event.target.checked)} />
          <p className="co-muted" role="status">{shown.length} {shown.length === 1 ? 'brand' : 'brands'}</p>
        </div>
        {shown.length ? (
          <div className="co-brands">
            {groupBrands(shown).map(group => (
              <section key={group.letter} aria-labelledby={`brands-${group.letter}`}>
                <h2 className="co-brands__letter" id={`brands-${group.letter}`}>{group.letter}</h2>
                <ul>
                  {group.brands.map(brand => (
                    <li key={brand.slug}><a href={brand.href}>{brand.name}</a>{brand.productCount > 0 && <span className="co-muted">{productsLabel(brand.productCount)}</span>}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : <p className="co-result">No brands match “{query.trim()}”.</p>}
      </Container>
    </div>
  );
}

/** #/brands/:slug: a brand's categories and most popular listed products. */
export function BrandPage() {
  const { slug } = useParams();
  const { status, data: brand, reload } = useAsyncData(() => loadBrand(slug), [slug]);
  if (status === 'ready') return brand ? <BrandView key={slug} brand={brand} /> : <PlaceholderPage route={{ type: 'not-found' }} />;
  return (
    <div className="co-page co-page--pad">
      <Container>
        <h1 className="zd-visually-hidden" id="page-title" tabIndex={-1}>Brand</h1>
        {status === 'error'
          ? <ErrorState title="We couldn’t load this brand" headingLevel={2} actions={<Button onClick={reload}>Try again</Button>}>Check your connection and try again.</ErrorState>
          : <LoadingRegion loading label="Loading the brand"><Skeleton height="3rem" width="14rem" /><Skeleton height="16rem" /></LoadingRegion>}
      </Container>
    </div>
  );
}

function BrandView({ brand }) {
  usePageTitle(brand.name);
  const isSample = useSiteStore(state => state.isSample);
  const filter = new URLSearchParams({ brand: brand.slug }).toString();
  return (
    <div className="co-page co-page--pad">
      <Container>
        <Breadcrumbs items={[{ label: 'Home', href: homeHref() }, { label: 'Brands', href: brandsHref() }, { label: brand.name }]} />
        <header className="co-head">
          <h1 className="zd-h1" id="page-title" tabIndex={-1}>{brand.name}</h1>
          <p className="co-muted">{brand.productCount ? `${productsLabel(brand.productCount)} listed.${isSample ? ' These are sample products.' : ''}` : 'No products listed yet.'}</p>
        </header>
        {brand.productCount ? (
          <>
            <ul className="co-chips" aria-label={`${brand.name} by category`}>
              {brand.categories.map(category => <li key={category.slug}><a href={categoryHref(category.slug, null, filter)}>{category.label} ({category.count})</a></li>)}
            </ul>
            <h2 className="zd-visually-hidden">Products</h2>
            <ul className="co-products">{brand.products.map(product => <li key={product.id}><ProductCard product={product} /></li>)}</ul>
            {brand.productCount > brand.products.length && <Button href={shopHref(filter)} variant="secondary">See all {productsLabel(brand.productCount)}</Button>}
          </>
        ) : (
          <EmptyState title="No products listed yet" headingLevel={2} actions={<><Button href={shopHref()}>Shop all products</Button><Button href={brandsHref()} variant="outline">All brands</Button></>}>
            Products will appear here when ZEEDAT confirms its range.
          </EmptyState>
        )}
      </Container>
    </div>
  );
}
