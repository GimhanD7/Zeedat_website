import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ArrowRight, Info } from 'lucide-react';
import { Breadcrumbs, Button, Container, EmptyState, ErrorState, Skeleton, SkeletonText } from '../components/ui/index.js';
import ProductGallery from '../components/product/ProductGallery.jsx';
import PurchasePanel from '../components/product/PurchasePanel.jsx';
import ProductRail from '../components/product/ProductRail.jsx';
import SpecificationTable from '../components/product/SpecificationTable.jsx';
import StickyPurchaseBar from '../components/product/StickyPurchaseBar.jsx';
import { addProductToCart, toggleCompare, toggleWishlist, useCompared, useWishlisted } from '../components/catalogue/productActions.js';
import { currentWhatsApp } from '../services/companyService.js';
import { PURCHASE_POLICIES } from '../config/productDetail.js';
import useProductDetail from '../hooks/useProductDetail.js';
import useProducts from '../hooks/useProducts.js';
import { useRecentlyViewedStore } from '../store/recentlyViewedStore.js';
import { buildSpecGroups } from '../utils/productSpecs.js';
import { cartHref, categoryHref, homeHref, infoHref, productHref, shopHref } from '../utils/routes.js';
import { defaultVariant, findVariant, findVariantById, isVariantPurchasable, selectionOf, variantLabel } from '../utils/variants.js';
import { whatsappInquiryHref } from '../utils/whatsapp.js';
import '../styles/catalogue.css';
import '../styles/product.css';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';
const routerPath = href => href.replace(/^#/, '');

function scrollToSection(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth', block: 'start' });
  target.focus({ preventScroll: true });
}

/** Route element for #/products/:productSlug (React Router). Keyed by slug in App. */
export default function ProductDetailsPage({ slug }) {
  const { status, product, related, accessories, retry } = useProductDetail(slug);

  useEffect(() => {
    if (status === 'ready') document.title = `${product.name} | ZEEDAT`;
    else if (status === 'not-found') document.title = `Product not found | ZEEDAT`;
    return () => { document.title = SITE_TITLE; };
  }, [status, product]);

  if (status === 'loading') return <ProductSkeleton />;
  if (status === 'error') {
    return <Container className="pd-state"><ErrorState title="We couldn’t load this product" actions={<Button onClick={retry}>Try again</Button>}>Check your connection and try again.</ErrorState></Container>;
  }
  if (status === 'not-found') {
    return (
      <Container className="pd-state">
        <h1 className="zd-visually-hidden" id="product-title" tabIndex={-1}>Product not found</h1>
        <EmptyState headingLevel={2} title="This product isn’t here" actions={<Button href={shopHref()}>Browse all products</Button>}>
          The link may be incorrect, or the product may no longer be listed.
        </EmptyState>
      </Container>
    );
  }
  return <ProductView product={product} related={related} accessories={accessories} />;
}

function ProductView({ product, related, accessories }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [quantity, setQuantity] = useState(1);
  const [stickyVisible, setStickyVisible] = useState(false);
  const actionsRef = useRef(null);
  const wishlisted = useWishlisted(product.id);
  const compared = useCompared(product.id);
  const recentIds = useRecentlyViewedStore(state => state.productIds);
  // Snapshot of what was viewed before this product, taken once per page.
  const [previouslyViewed] = useState(() => recentIds.filter(id => id !== product.id));

  const requested = params.get('variant');
  const fallback = defaultVariant(product);
  const variant = findVariantById(product, requested) || fallback;
  const selection = selectionOf(variant);
  const orderable = isVariantPurchasable(variant);
  const optionLabel = variantLabel(product, variant);
  const specGroups = useMemo(() => buildSpecGroups(product, variant), [product, variant]);
  const recent = useProducts(previouslyViewed).products.slice(0, 4);
  const pageUrl = `${window.location.origin}${window.location.pathname}${productHref(product.slug, { variant: variant.id === fallback?.id ? undefined : variant.id })}`;
  const whatsappHref = whatsappInquiryHref({ number: currentWhatsApp(), product, variantLabel: optionLabel, sku: variant.sku, url: pageUrl });

  // Record the visit; drop an unknown ?variant= so the URL always names a real option.
  useEffect(() => { useRecentlyViewedStore.getState().record(product.id); }, [product.id]);
  useEffect(() => {
    if (requested && !findVariantById(product, requested)) setParams({}, { replace: true });
  }, [requested, product, setParams]);
  // Content arrives after the route change, so focus the title once it exists.
  useEffect(() => { document.getElementById('product-title')?.focus({ preventScroll: true }); }, []);

  // Show the sticky bar once the purchase actions have scrolled above the viewport
  // (under the sticky header). A scroll listener, not IntersectionObserver: a fast
  // fling can jump the actions from below to above the viewport without an
  // intersection change, which would leave the bar hidden.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const element = actionsRef.current;
      const header = document.querySelector('.zd-header')?.getBoundingClientRect().bottom || 0;
      if (element) setStickyVisible(element.getBoundingClientRect().bottom < header);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(frame); };
  }, []);

  function select(nextSelection) {
    const next = findVariant(product, nextSelection);
    if (!next) return;
    setParams(next.id === fallback?.id ? {} : { variant: next.id }, { replace: true, preventScrollReset: true });
  }
  const add = () => addProductToCart(product, { variant, quantity });
  function buyNow() {
    if (addProductToCart(product, { variant, quantity, silent: true })) navigate(routerPath(cartHref()));
  }

  const crumbs = [
    { label: 'Home', href: homeHref() },
    { label: 'Shop', href: shopHref() },
    { label: product.category, href: categoryHref(product.categorySlug) },
    ...(product.subcategoryLabel ? [{ label: product.subcategoryLabel, href: categoryHref(product.categorySlug, product.subcategory) }] : []),
    { label: product.name },
  ];
  const sections = [
    { id: 'product-description', label: 'Description' },
    { id: 'product-specifications', label: 'Specifications' },
    { id: 'product-warranty', label: 'Warranty' },
    { id: 'product-delivery', label: 'Delivery' },
  ];

  return (
    <div className="pd-page zd-tone-light">
      <Container>
        <Breadcrumbs items={crumbs} className="pd-breadcrumbs" />
        {product.isSample && (
          <p className="ct-notice pd-notice"><Info size={18} aria-hidden="true" />
            <span><strong>Sample product.</strong> The name, brand, price, options, stock and images are placeholders for testing the store, not a ZEEDAT listing.</span>
          </p>
        )}

        <section className="pd-hero" aria-labelledby="product-title">
          <div className="pd-hero__media"><ProductGallery items={product.gallery} productName={product.name} /></div>
          <div className="pd-hero__summary">
            <PurchasePanel ref={actionsRef} product={product} variant={variant} selection={selection} onSelect={select}
              quantity={quantity} onQuantity={setQuantity} orderable={orderable} onAdd={add} onBuyNow={buyNow}
              wishlisted={wishlisted} onWishlist={() => toggleWishlist(product, { variant })}
              compared={compared} onCompare={() => toggleCompare(product)} whatsappHref={whatsappHref} onShowSection={scrollToSection} />
          </div>
        </section>

        <nav className="pd-sections" aria-label="Product information">
          <ul>{sections.map(section => <li key={section.id}><button type="button" onClick={() => scrollToSection(section.id)}>{section.label}</button></li>)}</ul>
        </nav>

        <section className="pd-info" aria-labelledby="product-description">
          <h2 className="pd-info__title" id="product-description" tabIndex={-1}>Description</h2>
          <div className="pd-info__body">
            <p className="pd-description">{product.description}</p>
            {product.highlights.length > 0 && (
              <>
                <h3 className="pd-info__subtitle">Key details</h3>
                <ul className="pd-highlights">{product.highlights.map(item => <li key={item}>{item}</li>)}</ul>
              </>
            )}
          </div>
        </section>

        <section className="pd-info" aria-labelledby="product-specifications">
          <h2 className="pd-info__title" id="product-specifications" tabIndex={-1}>Specifications</h2>
          <div className="pd-info__body">
            {optionLabel && <p className="pd-info__note">Shown for the selected option: <strong>{optionLabel}</strong></p>}
            <SpecificationTable groups={specGroups} caption={`Specifications for ${product.name}${optionLabel ? `, ${optionLabel}` : ''}`} />
          </div>
        </section>

        <section className="pd-info" aria-labelledby="product-warranty">
          <h2 className="pd-info__title" id="product-warranty" tabIndex={-1}>Warranty</h2>
          <div className="pd-info__body">
            {product.warranty
              ? <p>{product.warranty}</p>
              : <p className="pd-pending">Warranty coverage for this product is to be confirmed. It will be shown here once ZEEDAT confirms it.</p>}
            <a className="zd-link pd-info__link" href={infoHref(PURCHASE_POLICIES.warrantyInfoSlug)}>Warranty information <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </section>

        <section className="pd-info" aria-labelledby="product-delivery">
          <h2 className="pd-info__title" id="product-delivery" tabIndex={-1}>Delivery</h2>
          <div className="pd-info__body">
            {PURCHASE_POLICIES.delivery
              ? <p>{PURCHASE_POLICIES.delivery}</p>
              : <p className="pd-pending">Delivery areas, charges and times are to be confirmed. They will be shown before checkout opens.</p>}
            <a className="zd-link pd-info__link" href={infoHref(PURCHASE_POLICIES.deliveryInfoSlug)}>Delivery information <ArrowRight size={16} aria-hidden="true" /></a>
          </div>
        </section>

        <ProductRail id="rail-accessories" eyebrow="Pair it with" title="Compatible accessories" products={accessories} />
        <ProductRail id="rail-related" eyebrow={`More ${product.category.toLowerCase()}`} title="Related products" products={related}
          action={<a className="zd-link" href={categoryHref(product.categorySlug)}>View all <ArrowRight size={16} aria-hidden="true" /></a>} />
        <ProductRail id="rail-recent" title="Recently viewed" products={recent} />
      </Container>

      {stickyVisible && <StickyPurchaseBar product={product} variant={variant} optionLabel={optionLabel} orderable={orderable} onAdd={add} />}
    </div>
  );
}

function ProductSkeleton() {
  return (
    <div className="pd-page" aria-busy="true">
      <Container>
        <p className="zd-visually-hidden" role="status">Loading product</p>
        <div className="pd-hero pd-hero--loading">
          <div className="pd-hero__media"><Skeleton className="pd-skeleton__media" /></div>
          <div className="pd-hero__summary">
            <Skeleton variant="text" width="40%" />
            <Skeleton height="3rem" width="85%" />
            <Skeleton variant="text" width="30%" />
            <SkeletonText lines={3} />
            <Skeleton height="3.5rem" />
          </div>
        </div>
      </Container>
    </div>
  );
}
