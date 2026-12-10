import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Button, ErrorState, Select, Skeleton } from '../../components/ui/index.js';
import { plural } from '../format.js';

/** Search box for a list. Waits for a pause in typing before it asks for results. */
export function ListSearch({ label, placeholder, value = '', onChange }) {
  const [draft, setDraft] = useState(value);
  const timer = useRef(null);
  useEffect(() => { setDraft(value); }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <form className="ad-list-search" role="search" aria-label={label} onSubmit={event => { event.preventDefault(); clearTimeout(timer.current); onChange(draft.trim()); }}>
      <Search size={16} aria-hidden="true" />
      <input type="search" className="zd-input" aria-label={label} placeholder={placeholder} value={draft} autoComplete="off"
        onChange={event => { const next = event.target.value; setDraft(next); clearTimeout(timer.current); timer.current = setTimeout(() => onChange(next.trim()), 300); }} />
    </form>
  );
}

/** Compact filter menu; the empty value is "all". */
export function FilterSelect({ label, all, value = '', options, onChange }) {
  return <Select className="ad-filter" label={label} hideLabel value={value} onChange={event => onChange(event.target.value)} options={[...(all ? [{ value: '', label: all }] : []), ...options]} />;
}

/** Loading, error and count states around a list. `data` is { items, total, ... }. */
export function ListState({ data, error, loading, reload, noun, nouns, children }) {
  if (error) return <ErrorState compact title="The list could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>;
  if (!data) return <div className="ad-card ad-loading" aria-busy="true"><p className="zd-visually-hidden" role="status">Loading the list…</p>{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} height="2rem" />)}</div>;
  return (
    <div className="ad-card ad-list" aria-busy={loading || undefined} data-busy={loading || undefined}>
      <p className="ad-list__count" role="status">{plural(data.total, noun, nouns)}</p>
      {children}
    </div>
  );
}
