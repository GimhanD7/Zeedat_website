/** [1, 'gap', 4, 5, 6, 'gap', 9]: first, last and the pages around the current one. */
export function pageItems(page, pageCount) {
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])].filter(value => value >= 1 && value <= pageCount).sort((a, b) => a - b);
  const items = [];
  pages.forEach((value, index) => {
    if (index > 0 && value - pages[index - 1] === 2) items.push(value - 1);
    else if (index > 0 && value - pages[index - 1] > 2) items.push('gap');
    items.push(value);
  });
  return items;
}
