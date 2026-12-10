/** Questions matching every word of `query` (in the question or answer); empty groups are dropped. */
export function searchFaq(groups, query) {
  const words = String(query ?? '').toLowerCase().split(' ').filter(Boolean);
  if (!words.length) return groups;
  return groups
    .map(group => ({ ...group, items: group.items.filter(item => { const text = `${item.question} ${item.answer}`.toLowerCase(); return words.every(word => text.includes(word)); }) }))
    .filter(group => group.items.length > 0);
}
