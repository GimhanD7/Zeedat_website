/** One page of a list, in the shape admin list endpoints return. Out-of-range pages are clamped. */
export function paginate(rows, page = 1, pageSize = 15) {
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  return { items: rows.slice((current - 1) * pageSize, current * pageSize), total: rows.length, page: current, pages, pageSize };
}
