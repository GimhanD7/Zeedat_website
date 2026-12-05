export const RECENT_SEARCH_LIMIT = 6;

/** Adds a term to the front, de-duplicated case-insensitively, capped at the limit. */
export function addRecentSearch(list, rawTerm, limit = RECENT_SEARCH_LIMIT) {
  const term = String(rawTerm ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (term.length < 2) return list;
  const key = term.toLowerCase();
  return [term, ...list.filter(item => item.toLowerCase() !== key)].slice(0, limit);
}

export function removeRecentSearch(list, term) {
  return list.filter(item => item !== term);
}
