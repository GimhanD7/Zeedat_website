/*
 * Pure suggestion ranking used by the search service. Matching is accent- and
 * case-insensitive; every query word must prefix-match a word in the haystack.
 */
export const MIN_QUERY_LENGTH = 2;

export function normalize(value) {
  return String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9.,]+/g, ' ').trim();
}

function score(text, terms, query) {
  const haystack = normalize(text);
  if (!haystack) return 0;
  const words = haystack.split(' ');
  if (!terms.every(term => words.some(word => word.startsWith(term)))) return 0;
  if (haystack.startsWith(query)) return 3;
  if (words.some(word => word.startsWith(terms[0]))) return 2;
  return 1;
}

/**
 * @param {{ products, categories, brands }} index  products: { name, keywords, ... };
 *   categories: { label, keywords? }; brands: { name }.
 * @returns {{ products, categories, brands }} ranked, limited lists; empty when the query is too short.
 */
export function buildSuggestions(index, rawQuery, limits = { products: 5, categories: 4, brands: 3 }) {
  const query = normalize(rawQuery);
  const empty = { products: [], categories: [], brands: [] };
  if (query.length < MIN_QUERY_LENGTH) return empty;
  const terms = query.split(' ').filter(Boolean);

  const rank = (items, text, keywords, limit) => items
    .map((item, order) => {
      const primary = score(text(item), terms, query);
      const secondary = primary ? 0 : score(`${text(item)} ${keywords(item)}`, terms, query) * 0.5;
      return { item, value: primary || secondary, order };
    })
    .filter(entry => entry.value > 0)
    .sort((a, b) => b.value - a.value || a.order - b.order)
    .slice(0, limit)
    .map(entry => entry.item);

  return {
    products: rank(index.products || [], item => item.name, item => item.keywords || '', limits.products),
    categories: rank(index.categories || [], item => item.label, item => item.keywords || '', limits.categories),
    brands: rank(index.brands || [], item => item.name, () => '', limits.brands),
  };
}
