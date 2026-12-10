import { useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * List filters, sort and page in the URL query, so a filtered list can be
 * bookmarked and Back returns to it. `update` goes back to page 1 unless the
 * page itself is what changed.
 */
export default function useListQuery() {
  const [params, setParams] = useSearchParams();
  const text = params.toString();
  const query = useMemo(() => Object.fromEntries(new URLSearchParams(text)), [text]);
  function update(changes) {
    const next = new URLSearchParams(params);
    if (!('page' in changes)) next.delete('page');
    for (const [key, value] of Object.entries(changes)) { if (value === '' || value === null || (key === 'page' && value === 1)) next.delete(key); else next.set(key, value); }
    setParams(next, { replace: !('page' in changes) });
  }
  return { query, update, key: text };
}
