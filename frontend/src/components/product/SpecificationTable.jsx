/**
 * Renders specification groups built by utils/productSpecs.js. It knows no
 * specification names itself; unknown values show "To be confirmed".
 */
export default function SpecificationTable({ groups, caption }) {
  if (!groups.length) return <p className="zd-small">Specifications will be listed when the verified product data is added.</p>;
  return (
    <table className="pd-specs">
      <caption className="zd-visually-hidden">{caption}</caption>
      {groups.map(group => (
        <tbody key={group.title}>
          <tr className="pd-specs__group"><th scope="rowgroup" colSpan={2}>{group.title}</th></tr>
          {group.rows.map(row => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td className={row.value === null ? 'pd-specs__pending' : undefined}>{row.value ?? 'To be confirmed'}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}
