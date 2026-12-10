import variants from '../../generated/image-variants.json';

/**
 * <img> with WebP srcset when `npm run images` has generated variants for the
 * source; otherwise the original file. `sizes` must describe the rendered width.
 */
export function ResponsiveImage({ src, alt, sizes = '100vw', priority = false, className, style, ...props }) {
  const entry = variants[src];
  const srcSet = entry?.variants.map(item => `${item.src} ${item.width}w`).join(', ');
  const fallback = entry?.variants.at(-1)?.src || src;
  return (
    <img
      src={fallback} srcSet={srcSet} sizes={srcSet ? sizes : undefined} alt={alt}
      width={entry?.width} height={entry?.height}
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding={priority ? 'sync' : 'async'}
      className={className ? `zd-image ${className}` : 'zd-image'} style={style} {...props}
    />
  );
}
