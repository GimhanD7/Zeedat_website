import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, History, LoaderCircle, Package, Search, Tag, X } from 'lucide-react';
import { navCategories } from '../../config/navigation.js';
import { getSearchSuggestions } from '../../services/searchService.js';
import { useSiteStore } from '../../store/siteStore.js';
import { useRecentSearchStore } from '../../store/recentSearchStore.js';
import { categoryHref, searchHref } from '../../utils/routes.js';
import { MIN_QUERY_LENGTH, normalize } from '../../utils/searchSuggestions.js';
import useClickOutside from '../../hooks/useClickOutside.js';
import { categoryIcons } from './icons.js';

const DEBOUNCE_MS = 150;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Bolds the parts of `text` that match the typed words. */
function Highlight({ text, query }) {
  const terms = normalize(query).split(' ').filter(term => term.length > 0);
  if (!terms.length) return text;
  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  return text.split(pattern).map((part, index) => (index % 2 ? <mark key={index}>{part}</mark> : part));
}

/**
 * Site search combobox (ARIA 1.2 pattern). variant 'popover' shows suggestions
 * in a dropdown (desktop header); 'inline' shows them in the flow (mobile drawer).
 */
export default function SearchBar({ variant = 'popover', autoFocus = false, onNavigate, label = 'Search products, categories and brands' }) {
  const uid = useId();
  const inputId = `search-${uid}`;
  const listboxId = `search-listbox-${uid}`;
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [status, setStatus] = useState('idle');
  const [results, setResults] = useState(null);
  const isSample = useSiteStore(state => state.isSample);
  const recent = useRecentSearchStore(state => state.terms);
  const addRecent = useRecentSearchStore(state => state.add);
  const clearRecent = useRecentSearchStore(state => state.clear);
  const trimmed = query.trim();
  const searching = normalize(trimmed).length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!autoFocus) return undefined;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [autoFocus]);

  useEffect(() => {
    setActiveIndex(-1);
    if (!searching) { setStatus('idle'); setResults(null); return undefined; }
    setStatus('loading');
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getSearchSuggestions(trimmed, { signal: controller.signal })
        .then(data => { setResults(data); setStatus('ready'); })
        .catch(error => { if (error.name !== 'AbortError') setStatus('error'); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [trimmed, searching]);

  // Sections hold the visible options; `options` is the same list flattened for arrow keys.
  const sections = useMemo(() => {
    if (!searching) {
      const list = [];
      if (recent.length) list.push({ id: 'recent', title: 'Recent searches', clearable: true, options: recent.map(term => ({ kind: 'recent', id: `r-${term}`, label: term, term, href: searchHref(term) })) });
      list.push({ id: 'browse', title: 'Browse categories', options: navCategories.map(category => ({ kind: 'department', id: `d-${category.slug}`, label: category.label, icon: category.icon, href: categoryHref(category.slug) })) });
      return list;
    }
    const list = [{ id: 'query', title: null, options: [{ kind: 'query', id: 'q', label: trimmed, term: trimmed, href: searchHref(trimmed) }] }];
    if (results?.products.length) list.push({ id: 'products', title: 'Products', options: results.products.map(item => ({ kind: 'product', id: `p-${item.id}`, label: item.name, context: item.categoryLabel, image: item.image, href: item.href })) });
    if (results?.categories.length) list.push({ id: 'categories', title: 'Categories', options: results.categories.map(item => ({ kind: 'category', id: item.id, label: item.label, context: item.context, href: item.href })) });
    if (results?.brands.length) list.push({ id: 'brands', title: 'Brands', options: results.brands.map(item => ({ kind: 'brand', id: `b-${item.slug}`, label: item.name, href: item.href })) });
    return list;
  }, [searching, recent, results, trimmed]);

  const options = useMemo(() => sections.flatMap(section => section.options), [sections]);
  const optionDomId = index => `${listboxId}-opt-${index}`;
  const expanded = variant === 'inline' || open;
  const suggestionCount = options.filter(option => option.kind !== 'query').length;

  const close = useCallback(() => { setOpen(false); setActiveIndex(-1); }, []);
  useClickOutside(rootRef, close, open && variant === 'popover');

  function navigate(href, term) {
    if (term && normalize(term).length >= MIN_QUERY_LENGTH) addRecent(term);
    setQuery('');
    close();
    inputRef.current?.blur();
    onNavigate?.();
    window.location.hash = href.slice(1);
  }

  function choose(option) {
    // Remember what the person typed (or the recent term they picked), not the suggestion text.
    navigate(option.href, option.term ?? (searching ? trimmed : undefined));
  }

  function submit(event) {
    event.preventDefault();
    if (activeIndex >= 0 && options[activeIndex]) return choose(options[activeIndex]);
    if (!trimmed) return inputRef.current?.focus();
    return navigate(searchHref(trimmed), trimmed);
  }

  function onKeyDown(event) {
    const count = options.length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setOpen(true);
        if (count) setActiveIndex(index => (index + 1) % count);
        break;
      case 'ArrowUp':
        event.preventDefault();
        setOpen(true);
        if (count) setActiveIndex(index => (index <= 0 ? count - 1 : index - 1));
        break;
      case 'Escape':
        if (variant === 'popover' && open) { event.preventDefault(); close(); }
        else if (query) { event.preventDefault(); event.stopPropagation(); setQuery(''); }
        break;
      case 'Tab':
        close();
        break;
      default:
    }
  }

  useEffect(() => {
    if (activeIndex < 0) return;
    document.getElementById(optionDomId(activeIndex))?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  let index = -1;
  const announcement = !searching ? '' : status === 'loading' ? 'Loading suggestions' : status === 'error' ? 'Suggestions are unavailable. Press Enter to search.'
    : suggestionCount ? `${suggestionCount} suggestion${suggestionCount === 1 ? '' : 's'} available. Use the up and down arrows to review.` : 'No suggestions. Press Enter to search.';

  return (
    <div ref={rootRef} className={`zd-search-bar zd-search-bar--${variant}`}>
      <form role="search" onSubmit={submit} className="zd-search-bar__form">
        <label className="zd-visually-hidden" htmlFor={inputId}>{label}</label>
        <Search className="zd-search-bar__icon" size={18} aria-hidden="true" />
        <input
          ref={inputRef} id={inputId} className="zd-input zd-search-bar__input" type="search" value={query}
          placeholder="Search phones, laptops, accessories…" autoComplete="off" autoCorrect="off" spellCheck="false" enterKeyHint="search"
          role="combobox" aria-expanded={expanded} aria-controls={listboxId} aria-autocomplete="list"
          aria-activedescendant={expanded && activeIndex >= 0 ? optionDomId(activeIndex) : undefined}
          onChange={event => { setQuery(event.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        />
        {query && <button type="button" className="zd-search-bar__clear" aria-label="Clear search" onClick={() => { setQuery(''); inputRef.current?.focus(); }}><X size={16} aria-hidden="true" /></button>}
        <button type="submit" className="zd-search-bar__submit" aria-label="Submit search"><Search size={18} aria-hidden="true" /></button>
      </form>

      <p className="zd-visually-hidden" role="status" aria-live="polite">{expanded ? announcement : ''}</p>

      <div className="zd-search-bar__popup zd-tone-light" hidden={!expanded}>
        {sections.find(section => section.clearable) && (
          <div className="zd-search-bar__recent-actions">
            <button type="button" className="zd-link zd-caption" onClick={() => { clearRecent(); inputRef.current?.focus(); }}>Clear recent searches</button>
          </div>
        )}
        <div id={listboxId} role="listbox" aria-label="Search suggestions" className="zd-search-bar__listbox">
          {sections.map(section => (
            <div key={section.id} role="group" aria-labelledby={section.title ? `${listboxId}-${section.id}` : undefined} aria-label={section.title ? undefined : 'Search for your text'} className="zd-search-bar__group">
              {section.title && <div id={`${listboxId}-${section.id}`} className="zd-search-bar__group-title" role="presentation">{section.title}</div>}
              {section.options.map(option => {
                index += 1;
                const current = index;
                const DepartmentIcon = option.icon ? categoryIcons[option.icon] : null;
                return (
                  <div key={option.id} id={optionDomId(current)} role="option" aria-selected={activeIndex === current}
                    className={`zd-search-bar__option zd-search-bar__option--${option.kind}`}
                    onMouseDown={event => event.preventDefault()} onMouseMove={() => activeIndex !== current && setActiveIndex(current)}
                    onClick={() => choose(option)}>
                    <span className="zd-search-bar__option-media" aria-hidden="true">
                      {option.kind === 'recent' && <History size={16} />}
                      {option.kind === 'query' && <Search size={16} />}
                      {option.kind === 'department' && DepartmentIcon && <DepartmentIcon size={16} />}
                      {option.kind === 'category' && <Tag size={16} />}
                      {option.kind === 'brand' && <span className="zd-search-bar__monogram">{option.label.slice(0, 1)}</span>}
                      {option.kind === 'product' && (option.image ? <img src={option.image} alt="" loading="lazy" width="40" height="40" /> : <Package size={16} />)}
                    </span>
                    <span className="zd-search-bar__option-text">
                      {option.kind === 'query'
                        ? <span className="zd-search-bar__option-label">Search for “<strong>{option.label}</strong>”</span>
                        : <span className="zd-search-bar__option-label">{searching ? <Highlight text={option.label} query={trimmed} /> : option.label}</span>}
                      {option.context && <span className="zd-search-bar__option-context">{option.kind === 'category' ? `in ${option.context}` : option.context}</span>}
                    </span>
                    {option.kind !== 'query' && <ArrowUpRight className="zd-search-bar__option-go" size={16} aria-hidden="true" />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {searching && status === 'loading' && !results && <p className="zd-search-bar__state"><LoaderCircle className="zd-spin" size={16} aria-hidden="true" /> Finding suggestions…</p>}
        {searching && status === 'ready' && suggestionCount === 0 && <p className="zd-search-bar__state">No quick matches for “{trimmed}”. Press Enter to search everything.</p>}
        {searching && status === 'error' && <p className="zd-search-bar__state">Suggestions are unavailable right now. Press Enter to search.</p>}
        {isSample && searching && <p className="zd-search-bar__note">Suggestions come from the sample catalogue.</p>}
      </div>
    </div>
  );
}
