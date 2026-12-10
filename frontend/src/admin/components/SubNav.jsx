import { NavLink } from 'react-router';

/** Links between the pages of one section. items: [{ to, label, end }]. */
export default function SubNav({ label, items }) {
  return <nav className="ad-subnav" aria-label={label}>{items.map(item => <NavLink key={item.to} to={item.to} end={item.end}>{item.label}</NavLink>)}</nav>;
}
