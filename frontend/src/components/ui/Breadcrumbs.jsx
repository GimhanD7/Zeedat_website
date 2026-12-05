import { ChevronRight } from 'lucide-react';
import { cx } from '../../utils/cx.js';

/** items: [{ label, href }]; the last item is the current page and is not linked. */
export function Breadcrumbs({ items = [], className }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label="Breadcrumb" className={cx('zd-breadcrumbs', className)}>
      <ol>
        {items.map((item, index) => {
          const current = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {current ? <span aria-current="page">{item.label}</span> : <a href={item.href}>{item.label}</a>}
              {!current && <ChevronRight className="zd-breadcrumbs__sep" size={14} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
