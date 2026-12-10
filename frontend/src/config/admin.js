/*
 * ZEEDAT Admin settings (Module 11): sections, permissions and PROPOSED roles.
 *
 * SECURITY: nothing in this file protects anything. Permissions here only
 * decide what the interface shows, so staff are not offered pages they cannot
 * use. The whole admin bundle is public JavaScript. The PHP API checks the
 * session and the permission on every /admin request and answers 401 or 403
 * itself (backend/routes/api.php).
 */

/** `path` is relative to /admin. The pages are registered in admin/AdminApp.jsx. */
export const ADMIN_SECTIONS = [
  { id: 'dashboard', label: 'Dashboard', path: '', icon: 'dashboard', permission: 'dashboard.view', group: 'Overview' },
  { id: 'orders', label: 'Orders', path: 'orders', icon: 'orders', permission: 'orders.view', group: 'Sales' },
  { id: 'customers', label: 'Customers', path: 'customers', icon: 'customers', permission: 'customers.view', group: 'Sales' },
  { id: 'products', label: 'Products', path: 'products', icon: 'products', permission: 'products.view', group: 'Catalogue' },
  { id: 'inventory', label: 'Inventory', path: 'inventory', icon: 'inventory', permission: 'inventory.view', group: 'Catalogue' },
  { id: 'repairs', label: 'Repairs', path: 'repairs', icon: 'repairs', permission: 'repairs.view', group: 'Service' },
  { id: 'content', label: 'Website content', path: 'content', icon: 'content', permission: 'content.view', group: 'Website' },
  { id: 'promotions', label: 'Campaigns and coupons', path: 'promotions', icon: 'promotions', permission: 'promotions.view', group: 'Website' },
  { id: 'staff', label: 'Staff and roles', path: 'staff', icon: 'staff', permission: 'staff.manage', group: 'Administration' },
  { id: 'settings', label: 'Settings', path: 'settings', icon: 'settings', permission: 'settings.manage', group: 'Administration' },
];

/**
 * Every permission the interface knows. `.view` opens a section; the others
 * allow a change. `revenue.view` is separate so order staff can work without
 * seeing turnover, and refunds are separate from other order changes. Content
 * editors can prepare changes without being able to publish them.
 */
export const PERMISSIONS = [
  ...new Set(ADMIN_SECTIONS.map(section => section.permission)),
  'revenue.view', 'products.manage', 'inventory.adjust', 'orders.manage', 'orders.refund', 'customers.manage', 'repairs.manage', 'content.manage', 'content.publish', 'promotions.manage', 'audit.view',
];

/** What each permission means, for the Staff page. */
export const PERMISSION_LABELS = {
  'dashboard.view': 'See the dashboard', 'revenue.view': 'See revenue figures',
  'orders.view': 'See orders', 'orders.manage': 'Change order status, record payments and cancel', 'orders.refund': 'Request refunds',
  'customers.view': 'See customers', 'customers.manage': 'Suspend customer accounts',
  'products.view': 'See products', 'products.manage': 'Add and change products, categories and brands', 'inventory.view': 'See stock', 'inventory.adjust': 'Adjust stock',
  'repairs.view': 'See repairs', 'repairs.manage': 'Work on repairs and send quotations',
  'content.view': 'See website content', 'content.manage': 'Edit content drafts and images', 'content.publish': 'Publish website content',
  'promotions.view': 'See campaigns and coupons', 'promotions.manage': 'Change campaigns and coupons',
  'staff.manage': 'Manage staff accounts', 'settings.manage': 'Change store settings', 'audit.view': 'See the audit log',
};

/**
 * Proposed roles, for the owner to confirm. Used only by the mock backend (the
 * database has its own copy, seeded from database/seeds). The API sends the
 * signed-in person's permissions, and the interface checks those, never role names.
 */
export const PROPOSED_ROLES = [
  { id: 'owner', label: 'Owner', permissions: PERMISSIONS },
  { id: 'manager', label: 'Store manager', permissions: PERMISSIONS.filter(item => !['staff.manage', 'settings.manage'].includes(item)) },
  { id: 'sales', label: 'Sales staff', permissions: ['dashboard.view', 'orders.view', 'customers.view', 'products.view', 'inventory.view', 'orders.manage'] },
  { id: 'editor', label: 'Content editor', permissions: ['dashboard.view', 'products.view', 'content.view', 'content.manage', 'promotions.view'] },
  { id: 'technician', label: 'Repair technician', permissions: ['dashboard.view', 'repairs.view', 'inventory.view', 'repairs.manage'] },
];

/** Display check only (see the note above). */
export const can = (session, permission) => !permission || Boolean(session?.permissions?.includes(permission));
export const findAdminSection = id => ADMIN_SECTIONS.find(section => section.id === id) || null;

export function visibleSections(session) {
  const groups = [];
  for (const section of ADMIN_SECTIONS) {
    if (!can(session, section.permission)) continue;
    const group = groups.find(item => item.label === section.group);
    if (group) group.sections.push(section);
    else groups.push({ label: section.group, sections: [section] });
  }
  return groups;
}
