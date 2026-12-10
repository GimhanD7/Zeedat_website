import { useEffect, useMemo, useRef, useState } from 'react';
import { Info, Search, SearchX } from 'lucide-react';
import { Button, Container, Drawer, EmptyState, ErrorState, ProductCardSkeleton } from '../components/ui/index.js';
import { CatalogueHeader, SubcategoryNav } from '../components/catalogue/CatalogueHeader.jsx';
import { ActiveFilters, CatalogueToolbar } from '../components/catalogue/CatalogueToolbar.jsx';
import CatalogueCard from '../components/catalogue/CatalogueCard.jsx';
import FilterPanel from '../components/catalogue/FilterPanel.jsx';
import Pagination from '../components/catalogue/Pagination.jsx';
import QuickViewDialog from '../components/catalogue/QuickViewDialog.jsx';
import PlaceholderPage from './PlaceholderPage.jsx';
import useCatalogue from '../hooks/useCatalogue.js';
import { navCategories } from '../config/navigation.js';
import { CURRENCY, PAGE_SIZE, getSpecFilters } from '../config/catalogue.js';
import useSeo from '../hooks/useSeo.js';
import { describeRoute } from '../utils/pageMeta.js';
import { categoryHref, searchHref, shopHref } from '../utils/routes.js';
import {
  activeFilterChips, clearFilters, countActiveFilters, parseCatalogueQuery, serializeCatalogueQuery, setPage, setPriceRange, setSort, setView, toggleFilter,
} from '../utils/catalogueQuery.js';
import { cx } from '../utils/cx.js';
import { MIN_QUERY_LENGTH, normalize } from '../utils/searchSuggestions.js';
import '../styles/catalogue.css';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function Catalogue({ route, meta }) {
  const category = route.type === 'category' ? route.category : null;
  const sub = route.sub || null;
  const search = route.type === 'search' ? route.query : '';
  const query = (route.type === 'search' ? route.filters : route.query) || '';
  const specKeys = useMemo(() => getSpecFilters(category).map(filter => filter.key), [category]);
  // The URL is the source of truth: selections update instantly, results follow.
  const state = useMemo(() => parseCatalogueQuery(query, { specKeys }), [query, specKeys]);
  const { status, data, retry } = useCatalogue({ category, sub, query, search });

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [quickView, setQuickView] = useState(null);
  const pendingFocus = useRef(false);
  const resultsTitle = useRef(null);

  const hrefFor = next => {
    const nextQuery = serializeCatalogueQuery(next, { specKeys });
    if (search) return searchHref(search, nextQuery);
    return category ? categoryHref(category, sub || undefined, nextQuery) : shopHref(nextQuery);
  };
  const apply = next => { window.location.hash = hrefFor(next); };

  // Replace a hand-edited or out-of-range URL with its canonical form (no extra history entry).
  useEffect(() => {
    if (status !== 'ready' || !data || data.requestQuery !== query || data.query === query) return;
    window.history.replaceState(window.history.state, '', hrefFor(data.state));
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }, [status, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // After a pagination link, bring the new results into view and move focus to their heading.
  useEffect(() => {
    if (status !== 'ready' || !pendingFocus.current) return;
    pendingFocus.current = false;
    resultsTitle.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
    resultsTitle.current?.focus({ preventScroll: true });
  }, [status, data]);

  useSeo(category || search ? null : 'shop', meta.title);

  const activeCount = countActiveFilters(state);
  const chips = activeFilterChips(state, data?.facets, CURRENCY);
  const removeChip = chip => apply(chip.group === 'price' ? setPriceRange(state, null, null) : toggleFilter(state, chip.group, chip.value));
  const clearAll = () => apply(clearFilters(state));
  const loading = status === 'loading';
  const categories = data?.categories || navCategories.map(item => ({ slug: item.slug, label: item.label }));
  const categoryInfo = category ? navCategories.find(item => item.slug === category) : null;
  const categoryTotal = data?.categories.find(item => item.slug === category)?.count;

  const summary = search ? 'Matches in product names, brands, categories and model numbers.' : categoryInfo
    ? categoryInfo.groups.map(group => group.title).join(' · ')
    : 'Smartphones, laptops, desktops, accessories, gaming, audio, storage and networking.';

  const filterPanel = (
    <FilterPanel facets={data?.facets} state={state} currency={CURRENCY} brandNote={data?.isSample ? 'Placeholder brand names until the brand list is confirmed.' : undefined}
      onToggle={(group, value) => apply(toggleFilter(state, group, value))}
      onPrice={(min, max) => apply(setPriceRange(state, min, max))} />
  );

  let body;
  if (!data && status === 'error') {
    body = <ErrorState title="We couldn’t load these products" actions={<Button onClick={retry}>Try again</Button>}>Check your connection and try again.</ErrorState>;
  } else if (!data) {
    body = <div className="ct-grid">{Array.from({ length: PAGE_SIZE }, (_, index) => <ProductCardSkeleton key={index} />)}</div>;
  } else if (data.total === 0) {
    body = data.scopeTotal === 0 && search
      ? (
        <EmptyState icon={<SearchX size={28} />} title={`No products match “${search}”`} actions={<Button href={shopHref()} variant="secondary">Browse all products</Button>}>
          Check the spelling, or try a shorter or more general word such as a brand or product type.
        </EmptyState>
      ) : data.scopeTotal === 0
      ? (
        <EmptyState title={category ? `No ${meta.title.toLowerCase()} yet` : 'No products yet'} actions={categoryInfo && <Button href={categoryHref(categoryInfo.slug)} variant="secondary">Browse all {categoryInfo.label.toLowerCase()}</Button>}>
          Products in this section will appear here once they are added to the catalogue.
        </EmptyState>
      ) : (
        <EmptyState icon={<SearchX size={28} />} title="No products match these filters"
          actions={<Button onClick={clearAll} variant="secondary">Clear all filters</Button>}>
          Try removing a filter or widening the price range.
        </EmptyState>
      );
  } else {
    body = (
      <div className={cx(state.view === 'list' ? 'ct-list' : 'ct-grid')}>
        {data.items.map((product, index) => <CatalogueCard key={product.id} product={product} view={state.view} priority={index < 2} onQuickView={setQuickView} />)}
      </div>
    );
  }

  const announcement = status === 'ready' && data
    ? (data.total ? `${data.total} products found. Showing ${data.start} to ${data.end}.` : 'No products match these filters.')
    : '';

  return (
    <>
      <CatalogueHeader meta={meta} summary={summary} categories={categories} currentCategory={category} />
      {categoryInfo && data?.subcategories.length > 0 && (
        <div className="ct-subnav-band">
          <Container><SubcategoryNav category={categoryInfo} subcategories={data.subcategories} currentSub={sub} total={categoryTotal} /></Container>
        </div>
      )}

      <section className="ct-body zd-tone-light" aria-labelledby="catalogue-results">
        <Container>
          {data?.isSample && (
            <p className="ct-notice"><Info size={18} aria-hidden="true" />
              <span><strong>Sample catalogue.</strong> Products, brands, prices and stock levels are placeholders for testing the store, not ZEEDAT’s range or prices.</span>
            </p>
          )}
          <div className="ct-layout">
            <aside className="ct-sidebar" aria-label="Filters">
              <h2 className="ct-sidebar__title">Filter</h2>
              {filterPanel || null}
              {!data && status !== 'error' && <div className="ct-sidebar__loading" aria-hidden="true" />}
            </aside>

            <div className="ct-results">
              <div className="ct-results__head">
                <h2 className="ct-results__title" id="catalogue-results" ref={resultsTitle} tabIndex={-1}>
                  {data ? <>{data.total} <span>{data.total === 1 ? 'product' : 'products'}</span></> : status === 'error' ? 'Products' : 'Loading products'}
                </h2>
                {data?.total > 0 && <p className="ct-results__range">Showing {data.start}–{data.end} of {data.total}</p>}
              </div>
              <CatalogueToolbar sort={state.sort} view={state.view} activeCount={activeCount} filtersOpen={filtersOpen}
                onOpenFilters={() => setFiltersOpen(true)} onSort={value => apply(setSort(state, value))} onView={value => apply(setView(state, value))} />
              <ActiveFilters chips={chips} onRemove={removeChip} onClear={clearAll} />
              {status === 'error' && data && (
                <p className="ct-inline-error" role="alert">These results could not be updated. <button type="button" className="zd-link" onClick={retry}>Try again</button></p>
              )}
              <div className={cx('ct-results__body', loading && data && 'is-updating')} aria-busy={loading || undefined}>
                {body}
              </div>
              <p className="zd-visually-hidden" role="status">{loading ? 'Loading products' : announcement}</p>
              {data && <Pagination page={data.page} pageCount={data.pageCount} hrefForPage={page => hrefFor(setPage(state, page))} onNavigate={() => { pendingFocus.current = true; }} />}
            </div>
          </div>
        </Container>
      </section>

      <Drawer open={filtersOpen} onClose={() => setFiltersOpen(false)} side="left" title="Filters" closeLabel="Close filters" className="ct-filter-drawer"
        footer={<>
          <Button variant="outline" onClick={clearAll} disabled={!activeCount}>Clear all</Button>
          <Button onClick={() => setFiltersOpen(false)} loading={loading}>{data ? `Show ${data.total} ${data.total === 1 ? 'product' : 'products'}` : 'Show products'}</Button>
        </>}>
        <ActiveFilters chips={chips} onRemove={removeChip} onClear={clearAll} />
        {filterPanel}
      </Drawer>

      {quickView && <QuickViewDialog key={quickView.id} product={quickView} onClose={() => setQuickView(null)} />}
    </>
  );
}

function SearchPrompt({ meta }) {
  useSeo(null, meta.title);
  return (
    <>
      <CatalogueHeader meta={meta} summary="Search by product name, brand, category or model number." categories={navCategories.map(item => ({ slug: item.slug, label: item.label }))} currentCategory={null} />
      <section className="ct-body zd-tone-light"><Container>
        <EmptyState icon={<Search size={28} />} headingLevel={2} title="What are you looking for?" actions={<Button href={shopHref()} variant="secondary">Browse all products</Button>}>
          Type at least two letters in the search box at the top of the page.
        </EmptyState>
      </Container></section>
    </>
  );
}

/** Shop (all products), search results and category / sub-category pages. Unknown categories render the not-found page. */
export default function CataloguePage({ route }) {
  const meta = describeRoute(route);
  if (!meta) return <PlaceholderPage route={route} />;
  if (route.type === 'search' && normalize(route.query).length < MIN_QUERY_LENGTH) return <SearchPrompt meta={meta} />;
  return <Catalogue route={route} meta={meta} />;
}
