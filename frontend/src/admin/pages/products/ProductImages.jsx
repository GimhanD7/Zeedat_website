import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import { IconButton, TextField } from '../../../components/ui/index.js';
import { PRODUCT_IMAGE_LIMITS } from '../../../config/adminProducts.js';
import { checkAttachments, formatBytes } from '../../../utils/attachments.js';
import { cx } from '../../../utils/cx.js';
import Panel from '../../components/Panel.jsx';

/**
 * Product images: add, describe, reorder, remove. The first is the main image.
 * New files are shown from this browser and uploaded when the product is
 * saved; the server checks each file again.
 */
export default function ProductImages({ images, errors, onChange }) {
  const inputId = useId();
  const [rejected, setRejected] = useState([]);
  const [status, setStatus] = useState('');
  const [over, setOver] = useState(false);
  const types = Object.values(PRODUCT_IMAGE_LIMITS.types).join(', ');

  function add(list) {
    const existing = images.map(image => image.file || { name: image.id, size: -1, lastModified: 0 });
    const result = checkAttachments(existing, [...list], PRODUCT_IMAGE_LIMITS);
    setRejected(result.rejected);
    if (!result.accepted.length) return;
    onChange([...images, ...result.accepted.map(file => ({ id: `new-${file.name}-${file.size}-${file.lastModified}`, src: URL.createObjectURL(file), alt: '', file }))]);
    setStatus(`${result.accepted.length} added. Describe each image.`);
  }
  function move(index, step) {
    const next = [...images];
    next.splice(index + step, 0, next.splice(index, 1)[0]);
    onChange(next);
    setStatus(`Moved to position ${index + step + 1}.`);
  }
  function remove(index) {
    onChange(images.filter((_, position) => position !== index));
    setStatus('Image removed.');
    document.getElementById(inputId)?.focus();
  }

  return (
    <Panel title="Images" description="The first image is the main one.">
      <div className={cx('ad-drop', over && 'is-over')} onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); setOver(false); add(event.dataTransfer.files); }}>
        <input id={inputId} className="ad-drop__input" type="file" multiple accept={Object.keys(PRODUCT_IMAGE_LIMITS.types).join(',')} aria-describedby={`${inputId}-hint`} onChange={event => { add(event.target.files); event.target.value = ''; }} />
        <label htmlFor={inputId}><ImagePlus size={19} aria-hidden="true" />Choose images</label>
        <p className="zd-hint" id={`${inputId}-hint`}>Or drop them here. Up to {PRODUCT_IMAGE_LIMITS.maxFiles} images, {types}, {formatBytes(PRODUCT_IMAGE_LIMITS.maxBytes)} each.</p>
      </div>
      {rejected.length > 0 && <ul className="ad-failure ad-failure--list" role="alert">{rejected.map((item, index) => <li key={`${item.name}-${index}`}><strong>{item.name}</strong> {item.reason}</li>)}</ul>}
      {images.length > 0 && (
        <ul className="ad-images" aria-label="Product images">
          {images.map((image, index) => (
            <li key={image.id}>
              <span className="ad-images__thumb"><img src={image.src} alt="" /></span>
              <TextField id={`image-${index}-alt`} label={index === 0 ? 'Main image description' : `Image ${index + 1} description`} value={image.alt} maxLength={160} autoComplete="off" error={errors[`image-${index}-alt`]}
                onChange={event => onChange(images.map((item, position) => (position === index ? { ...item, alt: event.target.value } : item)))} />
              <span className="ad-row-actions">
                <IconButton label={`Move image ${index + 1} up`} icon={<ArrowUp size={16} />} disabled={index === 0} onClick={() => move(index, -1)} />
                <IconButton label={`Move image ${index + 1} down`} icon={<ArrowDown size={16} />} disabled={index === images.length - 1} onClick={() => move(index, 1)} />
                <IconButton label={`Remove image ${index + 1}`} icon={<Trash2 size={16} />} onClick={() => remove(index)} />
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="zd-visually-hidden" role="status">{status}</p>
    </Panel>
  );
}
