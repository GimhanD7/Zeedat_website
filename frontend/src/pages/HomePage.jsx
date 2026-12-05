import Icon from '../components/Icon.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { categories } from '../services/catalog.js';

export default function HomePage({ category, query, onQuery, onCategory, products }) {
  return <>
    <section className="hero" aria-labelledby="page-title">
      <div className="hero-art"><img src="/images/phone-hero.png" alt="Graphite concept smartphones in warm amber studio light" fetchPriority="high" width="1536" height="1024" /></div>
      <div className="container hero-content">
        <p className="eyebrow hero-eyebrow"><span /> CONNECTING YOU, ALWAYS.</p>
        <h1 id="page-title">YOUR NEXT<br />UPGRADE<br /><span>STARTS HERE.</span></h1>
        <p className="hero-description">The tech you love. The possibilities ahead.<br />Find your next everyday essential at ZEEDAT.</p>
        <div className="hero-actions"><a className="button button--yellow" href="#collection" onClick={() => onCategory('All tech')}>Explore the collection</a><a className="text-link" href="#care">Discover ZEEDAT Care</a></div>
        <div className="hero-footnote"><span className="small-line" /><span>SMARTPHONES. COMPUTERS. EVERYTHING IN BETWEEN.</span></div>
      </div>
      <span className="hero-caption">A GLIMPSE OF WHAT’S NEXT / CONCEPT SERIES</span>
    </section>

    <div className="category-ribbon" aria-hidden="true"><div className="container"><span>WORK SMARTER</span><b>✳</b><span>PLAY LOUDER</span><b>✳</b><span>STAY CONNECTED</span><b>✳</b><span>MAKE IT YOURS</span></div></div>

    <section className="section container categories-section" id="categories" aria-labelledby="categories-title">
      <div className="section-heading"><div><p className="eyebrow">FIND YOUR EVERYDAY</p><h2 id="categories-title">A world of tech.<br className="mobile-break" /> Your kind of thing.</h2></div><p>Big ideas. Small essentials.<br />Start with what moves you.</p></div>
      <div className="category-grid">{categories.map(item => <a className="category-card" href="#collection" key={item.name} onClick={() => onCategory(item.name)}><Icon name={item.icon} size={36} /><h3>{item.name}</h3><p>{item.caption}</p><span className="category-explore">Explore collection <Icon name="plus" size={18} /></span></a>)}</div>
    </section>

    <section className="section collection-section" id="collection" aria-labelledby="collection-title">
      <div className="container">
        <div className="section-heading"><div><p className="eyebrow">THE ZEEDAT EDIT</p><h2 id="collection-title">Meet your next upgrade.</h2></div><span className="collection-label">ILLUSTRATIVE COLLECTION</span></div>
        <div className="collection-toolbar">
          <div className="filter-list" role="group" aria-label="Filter collection by category">{['All tech', ...categories.map(item => item.name)].map(item => <button key={item} aria-pressed={category === item} className={category === item ? 'filter active' : 'filter'} onClick={() => onCategory(item)}>{item}</button>)}</div>
          <div className="search-field"><Icon name="search" size={18} /><label className="sr-only" htmlFor="search-products">Search sample collection</label><input id="search-products" type="search" placeholder="Find your tech" value={query} onChange={event => onQuery(event.target.value)} /></div>
        </div>
        <p className="result-count" role="status">{products.length} {products.length === 1 ? 'concept' : 'concepts'}{category !== 'All tech' ? ` in ${category}` : ' to explore'}{query ? ` matching “${query}”` : ''}</p>
        {products.length > 0 ? <div className="product-grid">{products.map(product => <ProductCard key={product.id} product={product} />)}</div> : <div className="empty-state"><Icon name="search" size={32} /><h3>No tech found this time.</h3><p>Try a different search or explore the full collection.</p><button className="button button--dark" onClick={() => onCategory('All tech')}>Reset collection</button></div>}
      </div>
    </section>

    <section className="campaign-section container" aria-label="Explore more collections">
      <a className="campaign campaign--gaming" href="#collection" onClick={() => onCategory('Gaming')}><div className="campaign-copy"><p className="eyebrow">FOR YOUR OFF HOURS</p><h2>LESS SCROLL.<br />MORE PLAY.</h2><span className="campaign-cta">Explore gaming</span></div><img src="/images/gaming.png" alt="Graphite concept gaming controller" loading="lazy" width="600" height="600" /></a>
      <a className="campaign campaign--audio" href="#collection" onClick={() => onCategory('Audio')}><div className="campaign-copy"><p className="eyebrow">SET YOUR OWN FREQUENCY</p><h2>YOUR WORLD.<br />YOUR SOUND.</h2><span className="campaign-cta">Explore audio</span></div><img src="/images/audio.png" alt="Black concept over-ear headphones" loading="lazy" width="600" height="600" /></a>
    </section>

    <section className="care-section section container" id="care" aria-labelledby="care-title">
      <div className="care-visual"><div className="care-word">CARE<span>+</span></div><div className="care-visual-bottom"><Icon name="tools" size={30} /><span>A LITTLE CARE.<br />A LOT MORE POSSIBILITY.</span></div></div>
      <div className="care-copy"><p className="eyebrow">ZEEDAT CARE</p><h2 id="care-title">A fresh start.<br />For the tech you love.</h2><p>Some things deserve a second life. We’re making room for mobile and computer care, right alongside your next upgrade.</p><div className="care-options"><span><Icon name="phone" /> Mobile care</span><span><Icon name="laptop" /> Computer care</span></div><p className="care-note">Service details and booking information are coming soon.</p><a className="text-link text-link--dark" href="#questions">Good to know</a></div>
    </section>

    <section className="questions-section section container" id="questions" aria-labelledby="questions-title">
      <div><p className="eyebrow">A LITTLE CLARITY</p><h2 id="questions-title">Good to know.</h2></div>
      <div className="faq-list">
        <details><summary>Can I order from this website yet?<Icon name="plus" /></summary><p>Not just yet. This is the first ZEEDAT storefront design. The collection uses illustrative devices to show the experience; purchases and payments are not enabled.</p></details>
        <details><summary>Are these the products you stock?<Icon name="plus" /></summary><p>The images and collection names are concepts. Real brands, models, prices, specifications, and stock information will be added after the catalog is confirmed.</p></details>
        <details><summary>How do I book a repair?<Icon name="plus" /></summary><p>ZEEDAT Care is being prepared. Confirmed services, contact details, and booking options will appear here when they are ready. No repair requests are collected in this preview.</p></details>
      </div>
    </section>
    <div className="closing-strip"><div className="container"><span>FIND WHAT’S NEXT.</span><a href="#collection" onClick={() => onCategory('All tech')}>Make it your everyday.</a><span className="closing-star" aria-hidden="true">✳</span></div></div>
  </>;
}
