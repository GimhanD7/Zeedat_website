-- Data every installation needs: PROPOSED roles and permissions
-- (frontend/src/config/admin.js), one branch, and settings with safe defaults.
-- No people, products, prices or contact details.

INSERT INTO permissions (name) VALUES
  ('dashboard.view'), ('orders.view'), ('customers.view'), ('products.view'), ('inventory.view'), ('repairs.view'),
  ('content.view'), ('promotions.view'), ('staff.manage'), ('settings.manage'), ('revenue.view'), ('products.manage'),
  ('inventory.adjust'), ('orders.manage'), ('orders.refund'), ('customers.manage'), ('repairs.manage'),
  ('content.manage'), ('content.publish'), ('promotions.manage'), ('audit.view');

INSERT INTO roles (slug, name) VALUES
  ('owner', 'Owner'), ('manager', 'Store manager'), ('sales', 'Sales staff'), ('editor', 'Content editor'), ('technician', 'Repair technician');

INSERT INTO role_permissions (role_id, permission_id)
  SELECT r.id, p.id FROM roles r JOIN permissions p ON r.slug = 'owner'
  OR (r.slug = 'manager' AND p.name NOT IN ('staff.manage', 'settings.manage'))
  OR (r.slug = 'sales' AND p.name IN ('dashboard.view', 'orders.view', 'customers.view', 'products.view', 'inventory.view', 'orders.manage'))
  OR (r.slug = 'editor' AND p.name IN ('dashboard.view', 'products.view', 'content.view', 'content.manage', 'promotions.view'))
  OR (r.slug = 'technician' AND p.name IN ('dashboard.view', 'repairs.view', 'inventory.view', 'repairs.manage'));

INSERT INTO branches (name, position) VALUES ('Main store', 0);

-- Online orders stay off, with no payment method, until the owner turns them on.
INSERT INTO settings (name, value) VALUES
  ('store.accepting_orders', 'false'),
  ('store.payment_methods', '[]'),
  ('store.sample_data', 'false'),
  ('inventory.by_branch', 'false'),
  ('content.homepage', NULL), ('content.navigation', NULL), ('content.footer', NULL), ('content.business', NULL), ('content.seo', NULL);

-- The concept images that ship with the website (frontend/public/images).
INSERT INTO media (path, original_name, alt, mime_type, width, height, bytes) VALUES
  ('/images/phone-hero.png', 'phone-hero.png', 'Concept image: graphite smartphones', 'image/png', 1536, 1024, 1775232),
  ('/images/laptop.png', 'laptop.png', 'Concept image: graphite laptop', 'image/png', 1254, 1254, 1435894),
  ('/images/audio.png', 'audio.png', 'Concept image: black over-ear headphones', 'image/png', 1254, 1254, 1734442),
  ('/images/gaming.png', 'gaming.png', 'Concept image: graphite game controller', 'image/png', 1254, 1254, 1897277);
