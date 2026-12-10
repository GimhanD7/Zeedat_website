/** Sorted copy of `rows`. Missing values always go last; ties keep their order. */
export function sortRows(rows, columns, sort) {
  const column = sort && columns.find(item => item.key === sort.key);
  if (!column) return rows;
  const read = column.sortValue || (row => row[column.key]);
  const sign = sort.direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const [left, right] = [read(a), read(b)];
    if (left == null || right == null) return (left == null) - (right == null);
    return sign * (typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'en', { numeric: true }));
  });
}
