import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';

export default function ProductDialog({ product, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);

  return <dialog ref={dialog} className="product-dialog" aria-labelledby="product-dialog-title" onCancel={onClose} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <button className="icon-button dialog-close" aria-label="Close product preview" onClick={onClose} autoFocus><Icon name="close" /></button>
    <div className="dialog-grid">
      <img className="dialog-image" src={product.image} alt={product.alt} />
      <div className="dialog-copy">
        <p className="eyebrow">{product.category} / Concept collection</p>
        <h2 id="product-dialog-title">{product.name}</h2>
        <p>{product.description}</p>
        <ul>{product.details.map(detail => <li key={detail}>{detail}</li>)}</ul>
        <p className="sample-notice">This is a design preview, not a product listing. Models, specifications, prices, and availability will be added with the real catalog.</p>
        <button className="button button--dark" onClick={onClose}>Keep exploring</button>
      </div>
    </div>
  </dialog>;
}
