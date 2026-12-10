import { NavLink } from 'react-router';
import { Boxes, LayoutDashboard, Megaphone, PanelsTopLeft, Package, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, ShoppingBag, Users, Wrench } from 'lucide-react';
import { Drawer } from '../../components/ui/index.js';
import { visibleSections } from '../../config/admin.js';
import { useAdminStore } from '../../store/adminStore.js';

const ICONS = { dashboard: LayoutDashboard, orders: ShoppingBag, customers: Users, products: Package, inventory: Boxes, repairs: Wrench, content: PanelsTopLeft, promotions: Megaphone, staff: ShieldCheck, settings: Settings };

/** Grouped links to the sections this session may see. */
function AdminNav({ collapsed = false }) {
  const session = useAdminStore(state => state.session);
  return (
    <nav className="ad-nav" aria-label="Admin sections">
      {visibleSections(session).map(group => (
        <div key={group.label} className="ad-nav__group">
          <p className="ad-nav__heading">{group.label}</p>
          <ul>
            {group.sections.map(section => {
              const Icon = ICONS[section.icon];
              return (
                <li key={section.id}>
                  <NavLink to={section.path ? `/admin/${section.path}` : '/admin'} end={!section.path} className="ad-nav__link" title={collapsed ? section.label : undefined}>
                    <Icon size={18} aria-hidden="true" /><span className="ad-nav__label">{section.label}</span>
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Desktop sidebar. Collapsing keeps the icons; labels stay available to screen readers and as tooltips. */
export function AdminSidebar() {
  const collapsed = useAdminStore(state => state.collapsed);
  const toggle = useAdminStore(state => state.toggleCollapsed);
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside className="ad-sidebar zd-tone-dark" aria-label="Admin menu">
      <NavLink to="/admin" end className="ad-sidebar__brand">
        <img src="/logo/zeedat-original.png" alt="ZEEDAT admin dashboard" width="2048" height="2048" decoding="async" />
        <span className="ad-sidebar__name" aria-hidden="true">Admin</span>
      </NavLink>
      <AdminNav collapsed={collapsed} />
      <button type="button" className="ad-sidebar__toggle" aria-expanded={!collapsed} title={collapsed ? 'Expand menu' : undefined} onClick={toggle}>
        <Icon size={18} aria-hidden="true" /><span className="ad-nav__label">{collapsed ? 'Expand menu' : 'Collapse menu'}</span>
      </button>
    </aside>
  );
}

/** The same links as a drawer, below 1024px. */
export function AdminMenuDrawer({ open, onClose }) {
  return (
    <Drawer open={open} onClose={onClose} side="left" title="Admin menu" closeLabel="Close menu" className="ad-menu">
      <AdminNav />
    </Drawer>
  );
}
