import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router';
import { visibleSections } from '../../config/admin.js';
import useClickOutside from '../../hooks/useClickOutside.js';
import { searchAdmin } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { cx } from '../../utils/cx.js';

const MIN_LENGTH = 2;

/**
 * Search across admin pages, orders, products and repairs (ARIA combobox).
 * "/" or Ctrl/Cmd+K focuses it; arrow keys move through the results, Enter
 * opens one and Escape closes the list. Results come from the service, which
 * leaves out anything the session may not see.
 */
export default function AdminSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState({ query: '', groups: [], failed: false });
  const [active, setActive] = useState(0);
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const listId = `results-${useId()}`;
  const navigate = useNavigate();
  const session = useAdminStore(state => state.session);
  const openRecord = useAdminStore(state => state.openRecord);
  const term = query.trim();
  const ready = term.length >= MIN_LENGTH;
  const searching = ready && records.query !== term;
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);

  useEffect(() => {
    setRecords({ query: '', groups: [], failed: false });
    if (!ready) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      searchAdmin(term, controller.signal).then(
        groups => setRecords({ query: term, groups, failed: false }),
        error => { if (error.name !== 'AbortError') setRecords({ query: term, groups: [], failed: true }); },
      );
    }, 150);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term, ready, session]);

  useEffect(() => {
    function onKeyDown(event) {
      const typing = event.target.closest?.('input, textarea, select, [contenteditable]');
      const shortcut = (event.key === '/' && !typing) || (event.key?.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey));
      if (!shortcut || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const groups = useMemo(() => {
    if (!ready) return [];
    const pages = visibleSections(session).flatMap(group => group.sections)
      .filter(section => section.label.toLowerCase().includes(term.toLowerCase()))
      .map(section => ({ title: section.label, detail: 'Admin page', path: section.path ? `/admin/${section.path}` : '/admin' }));
    const list = [...(pages.length ? [{ id: 'pages', label: 'Pages', items: pages }] : []), ...(searching ? [] : records.groups)];
    let index = 0;
    return list.map(group => ({ ...group, items: group.items.map(item => ({ ...item, index: index++ })) }));
  }, [ready, term, searching, records, session]);
  const items = groups.flatMap(group => group.items);
  const selected = Math.min(active, items.length - 1);
  const showing = open && ready;

  useEffect(() => {
    if (showing) document.getElementById(`${listId}-${selected}`)?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }, [showing, selected, listId]);

  function choose(item) {
    setOpen(false);
    setQuery('');
    if (item.record) openRecord(item.record);
    else navigate(item.path);
  }
  function onKeyDown(event) {
    if (event.key === 'Escape') { if (showing) event.preventDefault(); close(); return; }
    if (!showing || !items.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((selected + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (event.key === 'Enter' && !searching) {
      event.preventDefault();
      choose(items[selected]);
    }
  }

  const message = searching ? 'Searching…'
    : records.failed ? 'Search is not available right now. Try again.'
      : items.length ? `${items.length} ${items.length === 1 ? 'result' : 'results'}`
        : `Nothing matches “${term}”. Try an order number, product name or device.`;
  return (
    <div ref={rootRef} className="ad-search" role="search"
      onBlur={event => { if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) close(); }}>
      <Search className="ad-search__icon" size={17} aria-hidden="true" />
      <input ref={inputRef} type="text" className="ad-search__input" role="combobox" aria-label="Search orders, products and repairs"
        aria-expanded={showing} aria-controls={listId} aria-autocomplete="list" aria-activedescendant={showing && items.length ? `${listId}-${selected}` : undefined}
        placeholder="Search orders, products, repairs" autoComplete="off" spellCheck={false} value={query}
        onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown} />
      <kbd className="ad-search__key" aria-hidden="true">/</kbd>
      <div className="ad-search__panel" hidden={!showing}>
        <div id={listId} role="listbox" aria-label="Search results">
          {groups.map(group => (
            <div key={group.id} role="group" aria-labelledby={`${listId}-${group.id}`}>
              <p id={`${listId}-${group.id}`} className="ad-search__group">{group.label}</p>
              {group.items.map(item => (
                <div key={item.index} id={`${listId}-${item.index}`} role="option" aria-selected={item.index === selected}
                  className={cx('ad-search__option', item.index === selected && 'is-active')}
                  onPointerMove={() => setActive(item.index)} onPointerDown={event => event.preventDefault()} onClick={() => choose(item)}>
                  <span>{item.title}</span><span className="ad-search__detail">{item.detail}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
        <p className={cx('ad-search__message', items.length > 0 && !searching && !records.failed && 'zd-visually-hidden')} role="status">{showing ? message : ''}</p>
      </div>
    </div>
  );
}
