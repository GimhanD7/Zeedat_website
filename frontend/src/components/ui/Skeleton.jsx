import { cx } from '../../utils/cx.js';

/** Decorative placeholder. Wrap loading regions in <LoadingRegion> so the state is announced. */
export function Skeleton({ variant = 'block', width, height, className, style }) {
  return <span aria-hidden="true" className={cx('zd-skeleton', variant !== 'block' && `zd-skeleton--${variant}`, className)}
    style={{ width, height, ...style }} />;
}

export function SkeletonText({ lines = 3, lastLineWidth = '60%' }) {
  return <span aria-hidden="true" style={{ display: 'block' }}>
    {Array.from({ length: lines }, (_, index) => (
      <Skeleton key={index} variant="text" width={index === lines - 1 && lines > 1 ? lastLineWidth : '100%'} />
    ))}
  </span>;
}

export function ProductCardSkeleton() {
  return (
    <div className="zd-product-card" aria-hidden="true">
      <Skeleton variant="media" />
      <div className="zd-product-card__body">
        <Skeleton variant="text" width="35%" />
        <Skeleton variant="text" width="85%" height="1.1em" />
        <Skeleton variant="text" width="40%" height="1.2em" style={{ marginTop: 'var(--space-3)' }} />
      </div>
    </div>
  );
}

/** Marks a region busy and gives assistive tech a single text announcement. */
export function LoadingRegion({ loading, label = 'Loading', className, children }) {
  return (
    <div className={className} aria-busy={loading || undefined}>
      {loading && <span className="zd-visually-hidden" role="status">{label}</span>}
      {children}
    </div>
  );
}
