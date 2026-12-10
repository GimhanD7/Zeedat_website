import { ImageOff } from 'lucide-react';
import { cx } from '../../utils/cx.js';
import { DiagonalAccent } from './DiagonalAccent.jsx';

/**
 * Clearly identified stand-in for photography that has not been supplied yet.
 * The visible label is the identification; set `decorative` when nearby text
 * already names the subject (product cards).
 */
export function ImagePlaceholder({ label = 'Image placeholder', icon, decorative = false, className, style }) {
  const Icon = icon || ImageOff;
  return (
    <div className={cx('zd-placeholder-image', className)} style={style}
      role={decorative ? undefined : 'img'} aria-label={decorative ? undefined : label} aria-hidden={decorative || undefined}>
      <DiagonalAccent className="zd-placeholder-image__mark" />
      <span className="zd-placeholder-image__content">
        <Icon size={28} aria-hidden="true" />
        <span className="zd-placeholder-image__label">{label}</span>
      </span>
    </div>
  );
}
