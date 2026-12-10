import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton, Select } from '../../components/ui/index.js';
import { cx } from '../../utils/cx.js';
import { sortRows } from '../../utils/tableSort.js';

/**
 * Compact data table. When its container is narrow (phones, side panels) each
 * row becomes a labelled block instead of scrolling sideways; explicit roles
 * keep it a table for assistive technology.
 *
 * columns: [{ key, header, render?(row), sortValue?(row), align?: 'end', sortable?, primary?, wide? }]
 *   - `primary` is the row header, and the first line of a stacked row.
 *   - `wide` columns are left out when the table is not stacked but short of room.
 *   - values come from row[key] unless `render` / `sortValue` say otherwise.
 * remote: for lists the API sorts and pages: { sort: 'key:direction', page, pages, pageSize,
 *   total, onChange({ sort } | { page }) }. `rows` is then exactly the page to show.
 * caption: names the table (visually hidden). stack: 'md' (default) | 'sm' | 'never'.
 */
export default function DataTable({ caption, columns, rows, rowKey = 'id', pageSize = 0, initialSort = null, remote = null, stack = 'md', emptyText = 'Nothing to show for this period.', className }) {
  const [localSort, setLocalSort] = useState(initialSort); // { key, direction: 'asc' | 'desc' }
  const [page, setLocalPage] = useState(1);
  const [remoteKey, remoteDirection] = (remote?.sort || '').split(':');
  const sort = remote ? (remoteKey ? { key: remoteKey, direction: remoteDirection } : null) : localSort;
  const sorted = useMemo(() => (remote ? rows : sortRows(rows, columns, localSort)), [remote, rows, columns, localSort]);
  const size = remote ? remote.pageSize : pageSize;
  const total = remote ? remote.total : sorted.length;
  const pages = remote ? remote.pages : size ? Math.max(1, Math.ceil(total / size)) : 1;
  const current = Math.min(remote ? remote.page : page, pages); // the rows may shrink under a later page
  const visible = !remote && pageSize ? sorted.slice((current - 1) * pageSize, current * pageSize) : sorted;
  const sortable = columns.filter(column => column.sortable);

  const setPage = next => (remote ? remote.onChange({ page: next }) : setLocalPage(next));
  function setSort(next) {
    if (remote) { remote.onChange({ sort: next ? `${next.key}:${next.direction}` : '' }); return; }
    setLocalPage(1);
    setLocalSort(next);
  }
  function sortBy(key) {
    const firstDirection = columns.find(column => column.key === key).align === 'end' ? 'desc' : 'asc';
    setSort({ key, direction: sort?.key === key ? (sort.direction === 'asc' ? 'desc' : 'asc') : firstDirection });
  }

  if (!rows.length) return <p className="ad-empty">{emptyText}</p>;
  return (
    <div className={cx('ad-table-wrap', stack !== 'never' && `ad-table-wrap--${stack}`, className)}>
      {sortable.length > 0 && (
        <div className="ad-table__sort">
          <Select label="Sort by" value={sort ? `${sort.key}:${sort.direction}` : ''} onChange={event => {
            const [key, direction] = event.target.value.split(':');
            setSort(key ? { key, direction } : null);
          }} options={[...(sort ? [] : [{ value: '', label: 'Default order' }]), ...sortable.flatMap(column => [
            { value: `${column.key}:asc`, label: `${column.header}, ${column.align === 'end' ? 'low to high' : 'A to Z or oldest'}` },
            { value: `${column.key}:desc`, label: `${column.header}, ${column.align === 'end' ? 'high to low' : 'Z to A or newest'}` },
          ])]} />
        </div>
      )}
      <table className="ad-table" role="table">
        <caption className="zd-visually-hidden">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row">
            {columns.map(column => {
              const direction = sort?.key === column.key ? sort.direction : null;
              const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
              return (
                <th key={column.key} role="columnheader" scope="col" className={cx(column.align === 'end' && 'is-end', column.wide && 'is-wide')} aria-sort={direction ? `${direction}ending` : undefined}>
                  {column.sortable ? <button type="button" className="ad-table__sort-button" onClick={() => sortBy(column.key)}>{column.header}<Icon size={13} aria-hidden="true" /></button> : column.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {visible.map((row, index) => (
            <tr key={row[rowKey] ?? index} role="row">
              {columns.map(column => {
                const Cell = column.primary ? 'th' : 'td';
                return (
                  <Cell key={column.key} role={column.primary ? 'rowheader' : 'cell'} scope={column.primary ? 'row' : undefined} className={cx(column.align === 'end' && 'is-end', column.primary && 'is-primary', column.wide && 'is-wide')}>
                    <span className="ad-table__label" aria-hidden="true">{column.header}</span>
                    <span className="ad-table__value">{column.render ? column.render(row) : row[column.key]}</span>
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {pages > 1 && (
        <nav className="ad-table__pages" aria-label={`Pages of ${caption}`}>
          <p role="status">{(current - 1) * size + 1}–{Math.min(current * size, total)} of {total}</p>
          <IconButton label="Previous page" icon={<ChevronLeft size={18} />} disabled={current === 1} onClick={() => setPage(current - 1)} />
          <IconButton label="Next page" icon={<ChevronRight size={18} />} disabled={current === pages} onClick={() => setPage(current + 1)} />
        </nav>
      )}
    </div>
  );
}
