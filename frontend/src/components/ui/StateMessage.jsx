import { PackageOpen, TriangleAlert } from 'lucide-react';
import { cx } from '../../utils/cx.js';

function StateMessage({ kind, icon, title, children, actions, compact, headingLevel = 2, className, role }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className={cx('zd-state', `zd-state--${kind}`, compact && 'zd-state--compact', className)} role={role}>
      <span className="zd-state__icon" aria-hidden="true">{icon}</span>
      <Heading className="zd-state__title">{title}</Heading>
      {children && <div className="zd-state__text">{children}</div>}
      {actions && <div className="zd-state__actions">{actions}</div>}
    </div>
  );
}

/** Nothing to show yet (no results, empty cart). Offer a clear next step in `actions`. */
export function EmptyState({ icon = <PackageOpen size={28} />, ...props }) {
  return <StateMessage kind="empty" icon={icon} {...props} />;
}

/** Something failed. Say what happened in plain language and offer a retry. */
export function ErrorState({ icon = <TriangleAlert size={28} />, ...props }) {
  return <StateMessage kind="error" icon={icon} role="alert" {...props} />;
}
