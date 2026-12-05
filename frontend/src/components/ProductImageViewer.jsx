import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';

export default function ProductImageViewer({ product, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const overflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = overflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);
  return <dialog ref={dialog} className="image-viewer" aria-label={`${product.name} enlarged image`}
    onCancel={onClose} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <button className="icon-button image-viewer-close" onClick={onClose} aria-label="Close enlarged image" autoFocus><Icon name="close" /></button>
    <img src={product.image} alt={product.alt} />
    <p>Illustrative concept image · {product.name}</p>
  </dialog>;
}
