import Brand from './Brand.jsx';

export default function Footer({ onCategory }) {
  return (
    <footer className="site-footer" id="about">
      <div className="container footer-main">
        <div className="footer-intro"><Brand footer /><p>For the way you work.<br />For the way you play.<br />For your everyday.</p></div>
        <div><h2>Explore</h2><nav aria-label="Footer collection">{['Smartphones', 'Computers', 'Audio', 'Gaming'].map(category => <a key={category} href="#collection" onClick={() => onCategory(category)}>{category}</a>)}</nav></div>
        <div><h2>Discover ZEEDAT</h2><nav aria-label="Footer information"><a href="#care">Care & services</a><a href="#questions">Good to know</a><a href="#main">Back to top</a></nav></div>
        <div className="footer-message"><span className="eyebrow">ALWAYS IN YOUR CORNER</span><p>GOOD TECH.<br /><span>GREAT POSSIBILITIES.</span></p></div>
      </div>
      <div className="container footer-bottom"><span>© {new Date().getFullYear()} ZEEDAT</span><span>Design preview · Illustrative products, not live inventory.</span><span>CONNECTING YOU, ALWAYS.</span></div>
    </footer>
  );
}
