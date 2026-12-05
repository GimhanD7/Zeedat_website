/** 'Cases & covers' -> 'cases-covers'. Stable, URL-safe identifiers for navigation data. */
export function slugify(value) {
  return String(value)
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
