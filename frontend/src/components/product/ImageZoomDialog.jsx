import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react';
import { Button, Drawer, IconButton, ImagePlaceholder, ResponsiveImage } from '../ui/index.js';

const ZOOM = 2.5;

/**
 * Full-screen image view. "Zoom in" (or a click on the image) enlarges it
 * inside a scrollable, focusable viewport: pan with scroll, touch or the
 * arrow keys. The native dialog handles Escape and focus containment.
 */
export default function ImageZoomDialog({ items, index, productName, onIndexChange, onClose }) {
  const [zoomed, setZoomed] = useState(false);
  const viewport = useRef(null);
  const current = items[index];
  const count = items.length;
  const go = step => { onIndexChange((index + step + count) % count); setZoomed(false); };

  /** Toggles zoom, keeping the clicked point (or the centre) in view. */
  function toggle(point) {
    const element = viewport.current;
    const next = !zoomed;
    setZoomed(next);
    if (!next || !element) return;
    const box = element.getBoundingClientRect();
    const rx = point ? (point.x - box.left) / box.width : 0.5;
    const ry = point ? (point.y - box.top) / box.height : 0.5;
    requestAnimationFrame(() => {
      element.scrollLeft = rx * element.scrollWidth - box.width / 2;
      element.scrollTop = ry * element.scrollHeight - box.height / 2;
      element.focus({ preventScroll: true });
    });
  }

  return (
    <Drawer open side="full" onClose={onClose} title={productName} description={`Image ${index + 1} of ${count}`} closeLabel="Close image view" className="pd-zoom">
      <div className="pd-zoom__toolbar">
        {current.src && (
          <Button variant="outline" size="sm" aria-pressed={zoomed} onClick={() => toggle(null)}
            iconStart={zoomed ? <ZoomOut size={16} aria-hidden="true" /> : <ZoomIn size={16} aria-hidden="true" />}>
            {zoomed ? 'Zoom out' : 'Zoom in'}
          </Button>
        )}
        {count > 1 && <div className="pd-zoom__steps">
          <IconButton outline label="Previous image" icon={<ChevronLeft size={20} />} onClick={() => go(-1)} />
          <IconButton outline label="Next image" icon={<ChevronRight size={20} />} onClick={() => go(1)} />
        </div>}
      </div>
      <div ref={viewport} className={zoomed ? 'pd-zoom__viewport is-zoomed' : 'pd-zoom__viewport'}
        tabIndex={zoomed ? 0 : undefined} role={zoomed ? 'region' : undefined}
        aria-label={zoomed ? 'Zoomed image. Scroll or use the arrow keys to move around.' : undefined}>
        {current.src ? (
          <ResponsiveImage key={current.id} src={current.src} alt={current.alt} sizes={zoomed ? `${ZOOM * 100}vw` : '100vw'}
            className="pd-zoom__image" style={{ '--zoom': zoomed ? ZOOM : 1 }}
            onClick={event => toggle({ x: event.clientX, y: event.clientY })} />
        ) : <ImagePlaceholder key={current.id} label={current.label} className="pd-zoom__placeholder" />}
      </div>
    </Drawer>
  );
}
