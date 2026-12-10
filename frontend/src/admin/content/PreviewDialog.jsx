import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/ui/index.js';
import { cx } from '../../utils/cx.js';

const SIZES = [{ id: 'desktop', label: 'Desktop' }, { id: 'phone', label: 'Phone' }];
export const PREVIEW_READY = 'zeedat-preview-ready';
export const PREVIEW_CONTENT = 'zeedat-preview-content';

/**
 * Shows unpublished content in a frame with the real storefront components
 * (pages/content/PreviewPage.jsx). The frame asks for the content once it has
 * loaded; both sides accept messages from this site only.
 */
export default function PreviewDialog({ open, onClose, documents, campaigns = [] }) {
  const frame = useRef(null);
  const [size, setSize] = useState('desktop');
  useEffect(() => {
    if (!open) return undefined;
    const send = event => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== PREVIEW_READY) return;
      event.source.postMessage({ type: PREVIEW_CONTENT, documents: structuredClone(documents), campaigns: structuredClone(campaigns) }, window.location.origin);
    };
    window.addEventListener('message', send);
    return () => window.removeEventListener('message', send);
  }, [open, documents, campaigns]);
  return (
    <Modal open={open} onClose={onClose} title="Preview" description="Not published. Links are turned off here." className="ad-preview">
      <div className="ad-segments" role="group" aria-label="Screen size">
        {SIZES.map(item => <button key={item.id} type="button" className="ad-segments__item" aria-pressed={size === item.id} onClick={() => setSize(item.id)}>{item.label}</button>)}
      </div>
      <div className={cx('ad-preview__stage', `is-${size}`)}>{open && <iframe ref={frame} title="Preview of the website" src="#/admin/preview" />}</div>
    </Modal>
  );
}
