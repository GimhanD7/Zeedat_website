/** Horizontal bars with every value written out. items: [{ id, label, value }]. */
export default function BarList({ label, items, format = String }) {
  const max = Math.max(...items.map(item => item.value), 1);
  return (
    <ul className="ad-bars" aria-label={label}>
      {items.map(item => (
        <li key={item.id}>
          <span className="ad-bars__label">{item.label}</span>
          <span className="ad-bars__value">{format(item.value)}</span>
          <span className="ad-bars__track" aria-hidden="true"><span className="ad-bars__fill" style={{ width: `${(item.value / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}
