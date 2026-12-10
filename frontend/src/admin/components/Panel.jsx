import { useId } from 'react';
import { cx } from '../../utils/cx.js';

/** Titled white card for forms and details (charts use ChartCard). */
export default function Panel({ title, description, actions, className, children }) {
  const titleId = useId();
  return (
    <section className={cx('ad-card ad-panel', className)} aria-labelledby={titleId}>
      <header className="ad-panel__header">
        <div className="ad-panel__heading">
          <h2 id={titleId} className="ad-panel__title">{title}</h2>
          {description && <p className="ad-panel__description">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="ad-panel__body">{children}</div>
    </section>
  );
}
