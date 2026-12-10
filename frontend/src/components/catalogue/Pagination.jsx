import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cx } from '../../utils/cx.js';
import { pageItems } from '../../utils/pagination.js';

/**
 * Real links (shareable, work without JavaScript routing) for each page.
 * `onNavigate` lets the page move focus to the results after loading.
 */
export default function Pagination({ page, pageCount, hrefForPage, onNavigate }) {
  if (pageCount <= 1) return null;
  const items = pageItems(page, pageCount);
  const step = (target, label, icon, rel) => {
    const className = cx('ct-pagination__step', `ct-pagination__step--${rel}`);
    return target < 1 || target > pageCount
      ? <span className={cx(className, 'is-disabled')} aria-hidden="true">{icon}</span>
      : <a className={className} href={hrefForPage(target)} rel={rel} onClick={onNavigate} aria-label={label}>{icon}</a>;
  };

  return (
    <nav className="ct-pagination" aria-label="Pagination">
      {step(page - 1, 'Previous page', <ChevronLeft size={18} aria-hidden="true" />, 'prev')}
      <ol>
        {items.map((item, index) => (item === 'gap'
          ? <li key={`gap-${index}`} className="ct-pagination__gap" aria-hidden="true">…</li>
          : (
            <li key={item}>
              <a className={cx('ct-pagination__page', item === page && 'is-current')} href={hrefForPage(item)} onClick={onNavigate}
                aria-current={item === page ? 'page' : undefined} aria-label={`Page ${item}`}>{item}</a>
            </li>
          )))}
      </ol>
      {step(page + 1, 'Next page', <ChevronRight size={18} aria-hidden="true" />, 'next')}
      <p className="ct-pagination__summary">Page {page} of {pageCount}</p>
    </nav>
  );
}
