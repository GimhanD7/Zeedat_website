import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import { IconButton, ImagePlaceholder, ResponsiveImage } from '../ui/index.js';
import { cx } from '../../utils/cx.js';
import ImageZoomDialog from './ImageZoomDialog.jsx';

const SWIPE_DISTANCE = 40;

/**
 * Product images: main stage, thumbnails, previous/next, swipe on touch and
 * arrow keys. With a fine pointer the image magnifies under the cursor;
 * activating it opens a full-screen zoom view. Gallery entries without `src`
 * are labelled placeholders (no zoom).
 * items: [{ id, src | null, alt, label }]
 */
export default function ProductGallery({ items, productName }) {
  const [index, setIndex] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [lens, setLens] = useState(null);
  const swipe = useRef(null);
  const count = items.length;
  const current = items[index];
  const go = step => { setIndex(value => (value + step + count) % count); setLens(null); };
  const describe = (item, position) => `${item.src ? item.alt : item.label} (image ${position + 1} of ${count})`;

  function onKeyDown(event) {
    // The zoom dialog sits inside this element: its arrow keys pan the image instead.
    if (count < 2 || event.target.closest('input, select, textarea, dialog')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); go(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); go(-1); }
  }
  function onPointerMove(event) {
    if (event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    setLens({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 });
  }
  const onPointerDown = event => { if (event.pointerType !== 'mouse') swipe.current = event.clientX; };
  function onPointerUp(event) {
    if (swipe.current === null) return;
    const distance = event.clientX - swipe.current;
    swipe.current = null;
    if (count > 1 && Math.abs(distance) > SWIPE_DISTANCE) go(distance < 0 ? 1 : -1);
  }

  return (
    <div className="pd-gallery" role="group" aria-roledescription="gallery" aria-label={`${productName} images`} onKeyDown={onKeyDown}>
      <div className="pd-gallery__stage" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { swipe.current = null; }}>
        {current.src ? (
          <button type="button" className={cx('pd-gallery__zoom', lens && 'is-magnified')} aria-label={`Zoom: ${describe(current, index)}`}
            onClick={() => setZoomOpen(true)} onPointerMove={onPointerMove} onPointerLeave={() => setLens(null)}>
            <ResponsiveImage key={current.id} src={current.src} alt="" priority={index === 0} sizes="(min-width: 1024px) 58vw, 100vw"
              className="pd-gallery__image" style={lens ? { '--lens-x': `${lens.x}%`, '--lens-y': `${lens.y}%` } : undefined} />
            <span className="pd-gallery__hint" aria-hidden="true"><ZoomIn size={16} /> Zoom</span>
          </button>
        ) : <ImagePlaceholder key={current.id} label={current.label} className="pd-gallery__placeholder" />}
        {count > 1 && <>
          <IconButton className="pd-gallery__nav pd-gallery__nav--prev" label="Previous image" icon={<ChevronLeft size={20} />} onClick={() => go(-1)} />
          <IconButton className="pd-gallery__nav pd-gallery__nav--next" label="Next image" icon={<ChevronRight size={20} />} onClick={() => go(1)} />
          <p className="pd-gallery__count" aria-live="polite">{index + 1} / {count}<span className="zd-visually-hidden">: {current.src ? current.alt : current.label}</span></p>
        </>}
      </div>

      {count > 1 && (
        <ul className="pd-gallery__thumbs">
          {items.map((item, position) => (
            <li key={item.id}>
              <button type="button" className={cx('pd-gallery__thumb', position === index && 'is-current')} aria-current={position === index ? 'true' : undefined}
                aria-label={`Show ${describe(item, position)}`} onClick={() => { setIndex(position); setLens(null); }}>
                {item.src ? <ResponsiveImage src={item.src} alt="" sizes="6rem" /> : <ImagePlaceholder decorative label={item.label} className="pd-gallery__thumb-placeholder" />}
              </button>
            </li>
          ))}
        </ul>
      )}

      {zoomOpen && <ImageZoomDialog items={items} index={index} productName={productName} onIndexChange={setIndex} onClose={() => setZoomOpen(false)} />}
    </div>
  );
}
