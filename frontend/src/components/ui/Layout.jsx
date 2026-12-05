import { cx } from '../../utils/cx.js';
import { gridColumnStyle } from '../../utils/gridSpan.js';

export function Container({ as: Tag = 'div', narrow = false, className, children, ...props }) {
  return <Tag className={cx('zd-container', narrow && 'zd-container--narrow', className)} {...props}>{children}</Tag>;
}

/** Full-width band. tone: 'light' (shopping), 'pearl', or 'dark' (campaigns). */
export function Section({ as: Tag = 'section', tone = 'light', compact = false, className, children, ...props }) {
  return <Tag className={cx('zd-section', compact && 'zd-section--compact', `zd-tone-${tone}`, className)} {...props}>{children}</Tag>;
}

/** 12-column grid. Column gutters come from --grid-gap; `rowGap` adjusts vertical spacing, e.g. 'var(--space-8)'. */
export function Grid({ as: Tag = 'div', rowGap, className, style, children, ...props }) {
  return <Tag className={cx('zd-grid', className)} style={rowGap ? { '--zd-row-gap': rowGap, ...style } : style} {...props}>{children}</Tag>;
}

/** Grid column. span = mobile (and default); md = tablet >= 768px; lg = desktop >= 1024px. */
export function Col({ as: Tag = 'div', span, md, lg, startMd, startLg, className, style, children, ...props }) {
  return <Tag className={cx('zd-col', className)} style={{ ...gridColumnStyle({ span, md, lg, startMd, startLg }), ...style }} {...props}>{children}</Tag>;
}

export function Stack({ as: Tag = 'div', gap, className, style, children, ...props }) {
  return <Tag className={cx('zd-stack', className)} style={gap ? { '--zd-gap': gap, ...style } : style} {...props}>{children}</Tag>;
}

export function Cluster({ as: Tag = 'div', gap, className, style, children, ...props }) {
  return <Tag className={cx('zd-cluster', className)} style={gap ? { '--zd-gap': gap, ...style } : style} {...props}>{children}</Tag>;
}
