import { useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import ProductCard from '../components/ProductCard.jsx';
import ProductImageViewer from '../components/ProductImageViewer.jsx';
import { products } from '../services/catalog.js';
import { getProductDetails } from '../services/productDetails.js';
import '../styles/product-details.css';

export default function ProductDetailsPage({ product, onCategory }) {
  const [imageOpen, setImageOpen] = useState(false);
  useEffect(() => {
    document.title = product ? `${product.name} | ZEEDAT` : 'Product not found | ZEEDAT';
    return () => { document.title = 'ZEEDAT — Connecting You, Always.'; };
  }, [product]);

  if (!product) return <section className="container section product-not-found">
    <p className="eyebrow">LET’S FIND YOUR NEXT UPGRADE</p>
    <h1 id="product-title" tabIndex={-1}>This product isn’t here.</h1>
    <p>The link may be incorrect, or the product may no longer be available.</p>
    <a href="#collection" className="button button--yellow" onClick={() => onCategory('All tech')}>Explore the collection</a>
  </section>;

  const details = getProductDetails(product);
  const related = products.filter(item => item.id !== product.id).slice(0, 3);
  function goToSection(id) {
    const target = document.getElementById(id);
    target?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    target?.focus({ preventScroll: true });
  }

  return <div className="product-page">
    <div className="container">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <a href="#">Home</a><span aria-hidden="true">/</span>
        <a href="#collection" onClick={() => onCategory(product.category)}>{product.category}</a><span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>
      <section className="product-intro" aria-labelledby="product-title">
        <div className="product-gallery">
          <button className={`product-main-image product-main-image--${product.id}`} onClick={() => setImageOpen(true)} aria-label={`Enlarge image of ${product.name}`}>
            <img src={product.image} alt={product.alt} fetchPriority="high" width="900" height="900" />
            <span className="enlarge-label"><Icon name="plus" size={18} /> Explore the image</span>
          </button>
          <p className="gallery-caption"><span>CONCEPT SERIES / {product.category.toUpperCase()}</span><span>1 image</span></p>
        </div>
        <div className="product-summary">
          <p className="eyebrow">{product.tag}</p>
          <h1 id="product-title" tabIndex={-1}>{product.name}<span>.</span></h1>
          <p className="product-lead">{product.description}</p>
          <div className="finish-row"><span className="finish-swatch" /><span>Illustrated finish <strong>{product.finish}</strong></span></div>
          <div className="product-commercial"><div><span>Price</span><strong>{details.price ?? 'To be confirmed'}</strong></div><div><span>Availability</span><strong>{details.availability ?? 'Not yet listed'}</strong></div></div>
          <p className="product-disclosure">You’re exploring a concept product. Final models, specifications, pricing, and stock will be confirmed before ordering opens.</p>
          <div className="product-primary-actions"><button className="button button--yellow" onClick={() => goToSection('product-specifications')}>Explore specifications</button><a className="text-link text-link--dark" href="#collection" onClick={() => onCategory(product.category)}>Browse {product.category.toLowerCase()}</a></div>
          <div className="product-summary-note"><Icon name="search" size={18} /><span>Take a closer look. Find what fits your everyday.</span></div>
        </div>
      </section>
      <nav className="product-section-nav" aria-label="Product information sections">
        <button onClick={() => goToSection('product-overview')}>Overview</button>
        <button onClick={() => goToSection('product-specifications')}>Specifications</button>
        <button onClick={() => goToSection('product-support')}>Delivery & support</button>
      </nav>
      <section className="product-information" aria-labelledby="product-overview">
        <div><p className="eyebrow">THE BIG PICTURE</p><h2 id="product-overview" tabIndex={-1}>Made for your<br />kind of everyday.</h2></div>
        <div><p className="overview-copy">{product.description}</p><ul className="product-highlights">{details.highlights.map((highlight, index) => <li key={highlight}><span aria-hidden="true">0{index + 1}</span>{highlight}</li>)}</ul></div>
      </section>
      <section className="product-information" aria-labelledby="product-specifications">
        <div><p className="eyebrow">THE DETAILS MATTER</p><h2 id="product-specifications" tabIndex={-1}>A closer look.</h2><p className="information-note">Verified technical details will appear here when the real product is added.</p></div>
        <table className="specification-table"><caption className="sr-only">Specifications for {product.name}</caption><tbody>{details.specifications.map(spec => <tr key={spec.label}><th scope="row">{spec.label}</th><td>{spec.value ?? 'To be confirmed'}</td></tr>)}</tbody></table>
      </section>
      <section className="product-information" aria-labelledby="product-support">
        <div><p className="eyebrow">BEFORE YOU DECIDE</p><h2 id="product-support" tabIndex={-1}>Good to know.</h2></div>
        <div className="faq-list">
          <details><summary>Delivery & store collection<Icon name="plus" /></summary><p>Delivery areas, charges, estimated times, and store collection options have not been confirmed. They will be displayed before customers can place an order.</p></details>
          <details><summary>Warranty & returns<Icon name="plus" /></summary><p>Warranty coverage and return terms depend on the confirmed product. No warranty duration or return promise is offered for this concept listing.</p></details>
          <details><summary>What’s included?<Icon name="plus" /></summary><p>Package contents and accessories will be listed with the verified model. Illustrative images do not confirm what will be included.</p></details>
          <details><summary>Need help with your current device?<Icon name="plus" /></summary><p>Explore <a className="inline-link" href="#care">ZEEDAT Care</a> for the service preview. Booking and contact options are not available yet.</p></details>
        </div>
      </section>
      <section className="related-products" aria-labelledby="related-title"><div className="section-heading"><div><p className="eyebrow">KEEP EXPLORING</p><h2 id="related-title">More for your everyday.</h2></div><a href="#collection" className="text-link text-link--dark" onClick={() => onCategory('All tech')}>View all tech</a></div><div className="product-grid">{related.map(item => <ProductCard key={item.id} product={item} />)}</div></section>
    </div>
    {imageOpen && <ProductImageViewer product={product} onClose={() => setImageOpen(false)} />}
  </div>;
}
