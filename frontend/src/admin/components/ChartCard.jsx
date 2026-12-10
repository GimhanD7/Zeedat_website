import { useId, useState } from 'react';
import { ChartNoAxesColumn, Table2 } from 'lucide-react';
import { cx } from '../../utils/cx.js';

/**
 * Titled panel for a chart or list. With `table` (a DataTable of the same
 * numbers) it gets a Chart/Table switch, so every plotted value can also be
 * read as text. `legend`: [{ label, tone: 'current' | 'previous' }], needed
 * only for two or more series.
 */
export default function ChartCard({ title, description, legend, table, actions, className, children }) {
  const titleId = useId();
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={cx('ad-card ad-panel', className)} aria-labelledby={titleId}>
      <header className="ad-panel__header">
        <div className="ad-panel__heading">
          <h2 id={titleId} className="ad-panel__title">{title}</h2>
          {description && <p className="ad-panel__description">{description}</p>}
        </div>
        {actions}
        {table && (
          <button type="button" className="ad-panel__toggle" onClick={() => setShowTable(value => !value)}>
            {showTable ? <ChartNoAxesColumn size={16} aria-hidden="true" /> : <Table2 size={16} aria-hidden="true" />}
            {showTable ? 'Chart' : 'Table'}<span className="zd-visually-hidden"> view of {title}</span>
          </button>
        )}
      </header>
      {legend?.length > 1 && !showTable && (
        <ul className="ad-legend">{legend.map(item => <li key={item.label}><span className={`ad-legend__key ad-legend__key--${item.tone}`} aria-hidden="true" />{item.label}</li>)}</ul>
      )}
      <div className="ad-panel__body">{showTable ? table : children}</div>
    </section>
  );
}
