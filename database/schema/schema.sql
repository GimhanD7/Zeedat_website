-- ZEEDAT database schema. GENERATED from database/migrations by:
--   php backend/bin/console.php schema:build
-- Import it into an EMPTY database (phpMyAdmin or the mysql client).
-- An existing database is updated with: php backend/bin/console.php migrate

SET NAMES utf8mb4;
SET time_zone = '+00:00';

CREATE TABLE IF NOT EXISTS schema_migrations (
  version CHAR(4) NOT NULL,
  name VARCHAR(120) NOT NULL,
  checksum CHAR(64) NOT NULL,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (version)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- 0001_identity ----------

-- Accounts, roles, sessions and customers.
-- All times are stored in UTC. The site shows them in Sri Lanka time.

CREATE TABLE users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NULL COMMENT 'password_hash() output. NULL: cannot sign in until a password is set',
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL DEFAULT '',
  phone VARCHAR(20) NULL,
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  password_changed_at DATETIME NULL,
  last_login_at DATETIME NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Sign-in identity of customers and staff';

CREATE TABLE roles (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(40) NOT NULL,
  name VARCHAR(80) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE permissions (
  id SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(60) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE role_permissions (
  role_id SMALLINT UNSIGNED NOT NULL,
  permission_id SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (role_id, permission_id),
  KEY ix_role_permissions_permission (permission_id),
  CONSTRAINT fk_role_permissions_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE CASCADE,
  CONSTRAINT fk_role_permissions_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE user_roles (
  user_id BIGINT UNSIGNED NOT NULL,
  role_id SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (user_id, role_id),
  KEY ix_user_roles_role (role_id),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_user_roles_role FOREIGN KEY (role_id) REFERENCES roles (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='A user with at least one role is staff';

CREATE TABLE sessions (
  id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of the cookie value, never the value itself',
  area ENUM('customer', 'staff') NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  payload TEXT NOT NULL,
  remember TINYINT(1) NOT NULL DEFAULT 0,
  user_agent VARCHAR(255) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_active_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_sessions_user (user_id, area),
  KEY ix_sessions_last_active (last_active_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE password_resets (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  used_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (token_hash),
  KEY ix_password_resets_user (user_id),
  CONSTRAINT fk_password_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE rate_limits (
  bucket CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL COMMENT 'SHA-256 of the action and the IP address, email or reference',
  hits INT UNSIGNED NOT NULL DEFAULT 1,
  resets_at DATETIME NOT NULL,
  PRIMARY KEY (bucket),
  KEY ix_rate_limits_resets (resets_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE customers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL COMMENT 'NULL: a guest who ordered or requested a repair without an account',
  name VARCHAR(160) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(20) NULL,
  marketing_emails TINYINT(1) NOT NULL DEFAULT 0,
  status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  status_reason VARCHAR(500) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_customers_user (user_id),
  KEY ix_customers_email (email),
  KEY ix_customers_phone (phone),
  KEY ix_customers_name (name),
  CONSTRAINT fk_customers_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE customer_addresses (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(40) NOT NULL DEFAULT '',
  recipient VARCHAR(80) NOT NULL,
  phone VARCHAR(20) NULL,
  line1 VARCHAR(120) NOT NULL,
  line2 VARCHAR(120) NOT NULL DEFAULT '',
  city VARCHAR(60) NOT NULL,
  district VARCHAR(40) NOT NULL,
  postal_code CHAR(5) NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_customer_addresses_customer (customer_id, is_default),
  CONSTRAINT fk_customer_addresses_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0001', '0001_identity', 'd4603ccae529af248f94fbfadbd83ea79f2cc0369ba59e2bdcdc7d0f348b0a70');

-- ---------- 0002_catalogue ----------

-- Media library, categories, brands and products.

CREATE TABLE media (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  path VARCHAR(190) NOT NULL COMMENT 'Public address, for example /media/ab12.webp',
  original_name VARCHAR(160) NOT NULL,
  alt VARCHAR(160) NOT NULL DEFAULT '',
  mime_type VARCHAR(40) NOT NULL,
  width INT UNSIGNED NULL,
  height INT UNSIGNED NULL,
  bytes INT UNSIGNED NOT NULL,
  uploaded_by BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_path (path),
  KEY ix_media_created (created_at),
  KEY ix_media_user (uploaded_by),
  CONSTRAINT fk_media_user FOREIGN KEY (uploaded_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id INT UNSIGNED NULL COMMENT 'NULL: a main category. Sub-categories are one level deep',
  path VARCHAR(161) NOT NULL COMMENT 'slug, or parent-slug/slug. Keeps slugs unique inside their parent',
  slug VARCHAR(80) NOT NULL,
  name VARCHAR(60) NOT NULL,
  group_label VARCHAR(40) NULL COMMENT 'Heading of a sub-category in the menu',
  spec_template VARCHAR(80) NULL COMMENT 'Specification form of a main category (config/productDetail.js)',
  position INT NOT NULL DEFAULT 0,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_path (path),
  KEY ix_categories_parent (parent_id, position),
  CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id) REFERENCES categories (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE brands (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(80) NOT NULL,
  name VARCHAR(60) NOT NULL,
  is_visible TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_brands_slug (slug),
  UNIQUE KEY uq_brands_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE products (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(160) NOT NULL,
  name VARCHAR(120) NOT NULL,
  category_id INT UNSIGNED NOT NULL,
  subcategory_id INT UNSIGNED NULL,
  brand_id INT UNSIGNED NULL,
  description TEXT NOT NULL,
  keywords VARCHAR(255) NOT NULL DEFAULT '' COMMENT 'Extra words for search. Never shown',
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  popularity INT NOT NULL DEFAULT 0 COMMENT 'Order of "Most popular"',
  released_on DATE NULL,
  promo_from DATE NULL COMMENT 'Sri Lanka calendar day',
  promo_to DATE NULL COMMENT 'Last day of the promotion, included',
  warranty_type ENUM('unset', 'none', 'period') NOT NULL DEFAULT 'unset',
  warranty_months SMALLINT UNSIGNED NULL,
  warranty_provider ENUM('manufacturer', 'distributor', 'store') NULL,
  warranty_notes VARCHAR(500) NOT NULL DEFAULT '',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  published_at DATETIME NULL,
  archived_at DATETIME NULL COMMENT 'Products are archived, not deleted, so orders keep their link',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_products_slug (slug),
  KEY ix_products_shop (status, category_id, popularity),
  KEY ix_products_category (category_id),
  KEY ix_products_subcategory (subcategory_id),
  KEY ix_products_brand (brand_id, status),
  KEY ix_products_released (status, released_on),
  KEY ix_products_updated (updated_at),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_subcategory FOREIGN KEY (subcategory_id) REFERENCES categories (id) ON DELETE RESTRICT,
  CONSTRAINT fk_products_brand FOREIGN KEY (brand_id) REFERENCES brands (id) ON DELETE RESTRICT,
  CONSTRAINT ck_products_promo CHECK (promo_to IS NULL OR promo_from IS NULL OR promo_to >= promo_from)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_tags (
  product_id BIGINT UNSIGNED NOT NULL,
  category_id INT UNSIGNED NOT NULL COMMENT 'Another sub-category that also lists the product',
  PRIMARY KEY (product_id, category_id),
  KEY ix_product_tags_category (category_id),
  CONSTRAINT fk_product_tags_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_tags_category FOREIGN KEY (category_id) REFERENCES categories (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_options (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  axis VARCHAR(40) NOT NULL COMMENT 'colour, storage, configuration, capacity or length',
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_product_options_axis (product_id, axis),
  CONSTRAINT fk_product_options_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_option_values (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  option_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(60) NOT NULL,
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_product_option_values_label (option_id, label),
  CONSTRAINT fk_product_option_values_option FOREIGN KEY (option_id) REFERENCES product_options (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_variants (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  product_id BIGINT UNSIGNED NOT NULL,
  sku VARCHAR(40) NULL COMMENT 'Required before publishing. NULL while a draft has none',
  price DECIMAL(12,2) NULL COMMENT 'Regular price in LKR. NULL: not set yet, cannot be ordered',
  promo_price DECIMAL(12,2) NULL COMMENT 'Used between products.promo_from and promo_to',
  reorder_level INT UNSIGNED NOT NULL DEFAULT 5,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  retired_at DATETIME NULL COMMENT 'Removed from the product. Kept for orders and stock history',
  retired_sku VARCHAR(40) NULL COMMENT 'The SKU it had, freed for use elsewhere',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_product_variants_sku (sku),
  KEY ix_product_variants_product (product_id, retired_at, position),
  CONSTRAINT fk_product_variants_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE RESTRICT,
  CONSTRAINT ck_product_variants_price CHECK (price IS NULL OR price >= 0),
  CONSTRAINT ck_product_variants_promo CHECK (promo_price IS NULL OR promo_price > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Every product has at least one variant, which holds its price and stock';

CREATE TABLE variant_option_values (
  variant_id BIGINT UNSIGNED NOT NULL,
  option_value_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (variant_id, option_value_id),
  KEY ix_variant_option_values_value (option_value_id),
  CONSTRAINT fk_variant_option_values_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE CASCADE,
  CONSTRAINT fk_variant_option_values_value FOREIGN KEY (option_value_id) REFERENCES product_option_values (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_images (
  product_id BIGINT UNSIGNED NOT NULL,
  media_id BIGINT UNSIGNED NOT NULL,
  alt VARCHAR(160) NOT NULL DEFAULT '',
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (product_id, media_id),
  KEY ix_product_images_media (media_id),
  CONSTRAINT fk_product_images_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_product_images_media FOREIGN KEY (media_id) REFERENCES media (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE product_specifications (
  product_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('facet', 'detail') NOT NULL COMMENT 'facet: a shop filter value. detail: free text',
  spec_key VARCHAR(40) NOT NULL,
  value VARCHAR(255) NOT NULL,
  PRIMARY KEY (product_id, kind, spec_key),
  KEY ix_product_specifications_filter (kind, spec_key, value, product_id),
  CONSTRAINT fk_product_specifications_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0002', '0002_catalogue', 'c814f2a92c58b83c1e69e69fbf4ac48992d499be071549a46edd2b532f9fb857');

-- ---------- 0003_inventory_and_lists ----------

-- Stock by branch, and the saved carts and wishlists of signed-in customers.

CREATE TABLE branches (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  position INT NOT NULL DEFAULT 0 COMMENT 'Orders take stock from the first branch that has it',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_branches_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE inventory (
  variant_id BIGINT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (variant_id, branch_id),
  KEY ix_inventory_branch (branch_id),
  CONSTRAINT fk_inventory_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE RESTRICT,
  CONSTRAINT fk_inventory_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT ck_inventory_quantity CHECK (quantity >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Lock rows in (variant, branch) order before changing them';

-- Guests keep their cart and wishlist in the browser. Neither table stores a
-- price: prices always come from the catalogue.

CREATE TABLE carts (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_carts_customer (customer_id),
  CONSTRAINT fk_carts_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE cart_items (
  cart_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  position SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  added_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (cart_id, variant_id),
  KEY ix_cart_items_variant (variant_id),
  CONSTRAINT fk_cart_items_cart FOREIGN KEY (cart_id) REFERENCES carts (id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE CASCADE,
  CONSTRAINT ck_cart_items_quantity CHECK (quantity BETWEEN 1 AND 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wishlists (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wishlists_customer (customer_id),
  CONSTRAINT fk_wishlists_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wishlist_items (
  wishlist_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NOT NULL,
  variant_id BIGINT UNSIGNED NULL COMMENT 'The option chosen when it was saved, if any',
  added_at DATETIME(3) NOT NULL,
  PRIMARY KEY (wishlist_id, product_id),
  KEY ix_wishlist_items_product (product_id),
  KEY ix_wishlist_items_variant (variant_id),
  CONSTRAINT fk_wishlist_items_wishlist FOREIGN KEY (wishlist_id) REFERENCES wishlists (id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0003', '0003_inventory_and_lists', '27568a0fbe3ab6037e9dea434271389211c21547bf6e44a72e7ddafa6f65c5f7');

-- ---------- 0004_promotions ----------

-- Scheduled campaigns and discount codes.

CREATE TABLE promotions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(80) NOT NULL,
  starts_at DATETIME NULL COMMENT 'UTC. A draft may have no dates',
  ends_at DATETIME NULL,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft' COMMENT 'Scheduled, running or ended follows from the dates',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_promotions_running (status, starts_at, ends_at),
  CONSTRAINT ck_promotions_dates CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='A campaign: replaces banners and adds offers between two dates';

CREATE TABLE banners (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  promotion_id BIGINT UNSIGNED NOT NULL,
  placement ENUM('hero', 'announcement') NOT NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  content LONGTEXT NOT NULL COMMENT 'JSON with the fields of CAMPAIGN_FIELDS (config/content.js)',
  PRIMARY KEY (id),
  UNIQUE KEY uq_banners_placement (promotion_id, placement),
  CONSTRAINT fk_banners_promotion FOREIGN KEY (promotion_id) REFERENCES promotions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE promotion_products (
  promotion_id BIGINT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NULL COMMENT 'NULL while a draft row is unfinished',
  label VARCHAR(20) NOT NULL DEFAULT '',
  PRIMARY KEY (promotion_id, position),
  KEY ix_promotion_products_product (product_id),
  CONSTRAINT fk_promotion_products_promotion FOREIGN KEY (promotion_id) REFERENCES promotions (id) ON DELETE CASCADE,
  CONSTRAINT fk_promotion_products_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE coupons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(24) NOT NULL,
  description VARCHAR(120) NOT NULL DEFAULT '',
  type ENUM('percent', 'fixed') NOT NULL,
  value DECIMAL(12,2) NOT NULL,
  min_subtotal DECIMAL(12,2) NULL,
  max_discount DECIMAL(12,2) NULL,
  starts_on DATE NULL COMMENT 'Sri Lanka calendar day',
  ends_on DATE NULL COMMENT 'Last day, included',
  usage_limit INT UNSIGNED NULL,
  per_customer_limit INT UNSIGNED NULL,
  status ENUM('active', 'paused') NOT NULL DEFAULT 'active',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_coupons_code (code),
  CONSTRAINT ck_coupons_value CHECK (value > 0 AND (type = 'fixed' OR value <= 100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0004', '0004_promotions', 'e726ae541c0df64ded8f646cbd9bf8c3c4781b9cf43d4fb4b9c209b7ffc7e31a');

-- ---------- 0005_orders ----------

-- Orders keep a copy of every name, price and address as it was when the order
-- was placed. Later catalogue or profile changes never alter an order.

CREATE TABLE orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference VARCHAR(40) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  status ENUM('placed', 'confirmed', 'packed', 'dispatched', 'delivered', 'ready-for-pickup', 'collected', 'cancelled') NOT NULL DEFAULT 'placed',
  fulfilment ENUM('delivery', 'pickup') NOT NULL,
  payment_method ENUM('card', 'bank-transfer', 'cash-on-delivery', 'pay-at-store') NOT NULL,
  contact_name VARCHAR(160) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  ship_recipient VARCHAR(80) NULL,
  ship_line1 VARCHAR(120) NULL,
  ship_line2 VARCHAR(120) NULL,
  ship_city VARCHAR(60) NULL,
  ship_district VARCHAR(40) NULL,
  ship_province VARCHAR(40) NULL,
  ship_postal_code CHAR(5) NULL,
  ship_notes VARCHAR(200) NULL,
  currency CHAR(3) NOT NULL DEFAULT 'LKR',
  item_count INT UNSIGNED NOT NULL,
  subtotal DECIMAL(12,2) NOT NULL,
  discount_total DECIMAL(12,2) NOT NULL DEFAULT 0,
  delivery_fee DECIMAL(12,2) NULL COMMENT 'NULL: not confirmed when the order was placed',
  total DECIMAL(12,2) NOT NULL COMMENT 'subtotal - discount_total + delivery_fee (when known)',
  coupon_id BIGINT UNSIGNED NULL,
  coupon_code VARCHAR(24) NULL,
  coupon_label VARCHAR(120) NULL,
  idempotency_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL COMMENT 'SHA-256. A repeated request returns the first order',
  request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  placed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_reference (reference),
  UNIQUE KEY uq_orders_idempotency (idempotency_key),
  KEY ix_orders_placed (placed_at),
  KEY ix_orders_status (status, placed_at),
  KEY ix_orders_customer (customer_id, placed_at),
  KEY ix_orders_coupon (coupon_id),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_coupon FOREIGN KEY (coupon_id) REFERENCES coupons (id) ON DELETE SET NULL,
  CONSTRAINT ck_orders_amounts CHECK (subtotal >= 0 AND discount_total >= 0 AND discount_total <= subtotal AND total >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  product_id BIGINT UNSIGNED NULL,
  variant_id BIGINT UNSIGNED NULL,
  product_name VARCHAR(120) NOT NULL,
  option_label VARCHAR(200) NULL,
  sku VARCHAR(40) NULL,
  category_slug VARCHAR(80) NOT NULL,
  image_path VARCHAR(190) NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  regular_price DECIMAL(12,2) NOT NULL,
  unit_price DECIMAL(12,2) NOT NULL COMMENT 'What the customer paid for one',
  line_total DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_order_items_order (order_id),
  KEY ix_order_items_product (product_id),
  KEY ix_order_items_variant (variant_id),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products (id) ON DELETE SET NULL,
  CONSTRAINT fk_order_items_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE SET NULL,
  CONSTRAINT ck_order_items_amounts CHECK (quantity > 0 AND unit_price >= 0 AND line_total = unit_price * quantity)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE payments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  kind ENUM('charge', 'refund') NOT NULL DEFAULT 'charge',
  status ENUM('awaiting', 'due', 'paid', 'not-charged', 'requested', 'withdrawn') NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  reference VARCHAR(80) NULL COMMENT 'Bank, receipt or provider reference. Never card data',
  reason VARCHAR(80) NULL,
  note VARCHAR(500) NULL,
  created_by BIGINT UNSIGNED NULL,
  actor_name VARCHAR(160) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_payments_order (order_id, kind, status),
  KEY ix_payments_status (kind, status),
  KEY ix_payments_user (created_by),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_payments_user FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT ck_payments_amount CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='One charge per order, and its refund requests';

CREATE TABLE order_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(30) NOT NULL,
  note VARCHAR(600) NULL,
  user_id BIGINT UNSIGNED NULL COMMENT 'Staff member. NULL: the customer',
  actor_name VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_order_status_history_order (order_id, id),
  KEY ix_order_status_history_user (user_id),
  CONSTRAINT fk_order_status_history_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_order_status_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE coupon_redemptions (
  order_id BIGINT UNSIGNED NOT NULL,
  coupon_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  email VARCHAR(254) NOT NULL COMMENT 'The per-customer limit also counts guest orders by email',
  amount DECIMAL(12,2) NOT NULL,
  released_at DATETIME NULL COMMENT 'Set when the order is cancelled, so the code can be used again',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (order_id),
  KEY ix_coupon_redemptions_coupon (coupon_id, released_at),
  KEY ix_coupon_redemptions_email (coupon_id, email),
  KEY ix_coupon_redemptions_customer (customer_id),
  CONSTRAINT fk_coupon_redemptions_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_coupon_redemptions_coupon FOREIGN KEY (coupon_id) REFERENCES coupons (id) ON DELETE RESTRICT,
  CONSTRAINT fk_coupon_redemptions_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stock_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  variant_id BIGINT UNSIGNED NOT NULL,
  branch_id INT UNSIGNED NOT NULL,
  quantity_change INT NOT NULL,
  total_before INT NOT NULL COMMENT 'In all branches',
  total_after INT NOT NULL,
  reason VARCHAR(40) NOT NULL,
  note VARCHAR(300) NOT NULL DEFAULT '',
  order_id BIGINT UNSIGNED NULL,
  user_id BIGINT UNSIGNED NULL,
  actor_name VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_stock_movements_variant (variant_id, id),
  KEY ix_stock_movements_order (order_id, reason),
  KEY ix_stock_movements_branch (branch_id),
  KEY ix_stock_movements_user (user_id),
  CONSTRAINT fk_stock_movements_variant FOREIGN KEY (variant_id) REFERENCES product_variants (id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_order FOREIGN KEY (order_id) REFERENCES orders (id) ON DELETE RESTRICT,
  CONSTRAINT fk_stock_movements_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT ck_stock_movements_total CHECK (total_after >= 0 AND quantity_change <> 0 AND total_after = total_before + quantity_change)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Written in the same transaction as inventory. Never edited';

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0005', '0005_orders', 'c804ba44ae19d82369484622db922b42de71d4645c4f9e2adf1e2b05ccf88635');

-- ---------- 0006_repairs ----------

-- ZEEDAT Care: requests, inspection notes, quotations and progress.

CREATE TABLE repair_devices (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  device_type ENUM('mobile-phone', 'laptop', 'desktop') NOT NULL,
  brand_slug VARCHAR(60) NOT NULL,
  brand VARCHAR(60) NOT NULL,
  model VARCHAR(80) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_repair_devices_model (device_type, brand_slug, model)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Brands and models offered in the booking form';

CREATE TABLE repair_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  reference VARCHAR(40) NOT NULL,
  customer_id BIGINT UNSIGNED NOT NULL,
  status ENUM('request-received', 'device-inspection', 'quotation-pending', 'customer-approval', 'repair-in-progress', 'ready-for-collection', 'completed', 'cancelled') NOT NULL DEFAULT 'request-received',
  approval ENUM('none', 'draft', 'waiting', 'approved', 'declined') NOT NULL DEFAULT 'none',
  device_type ENUM('mobile-phone', 'laptop', 'desktop') NOT NULL,
  device_name VARCHAR(160) NOT NULL,
  device_serial VARCHAR(80) NULL,
  service_type ENUM('repair', 'upgrade') NOT NULL,
  topic VARCHAR(40) NOT NULL,
  description TEXT NOT NULL,
  preferred_date DATE NULL,
  alternative_date DATE NULL,
  time_preference ENUM('any', 'morning', 'afternoon') NOT NULL DEFAULT 'any',
  contact_name VARCHAR(160) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  contact_phone VARCHAR(20) NOT NULL,
  technician_id BIGINT UNSIGNED NULL,
  work_summary VARCHAR(1000) NULL,
  work_done_at DATETIME NULL,
  work_done_by VARCHAR(160) NULL,
  version INT UNSIGNED NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_repair_requests_reference (reference),
  KEY ix_repair_requests_created (created_at),
  KEY ix_repair_requests_status (status, created_at),
  KEY ix_repair_requests_customer (customer_id, created_at),
  KEY ix_repair_requests_technician (technician_id, status),
  CONSTRAINT fk_repair_requests_customer FOREIGN KEY (customer_id) REFERENCES customers (id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_requests_technician FOREIGN KEY (technician_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repair_status_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  repair_id BIGINT UNSIGNED NOT NULL,
  status VARCHAR(30) NOT NULL,
  note VARCHAR(600) NULL,
  user_id BIGINT UNSIGNED NULL COMMENT 'Staff member. NULL: the customer',
  actor_name VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_repair_status_history_repair (repair_id, id),
  KEY ix_repair_status_history_user (user_id),
  CONSTRAINT fk_repair_status_history_repair FOREIGN KEY (repair_id) REFERENCES repair_requests (id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_status_history_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repair_notes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  repair_id BIGINT UNSIGNED NOT NULL,
  body VARCHAR(1000) NOT NULL,
  user_id BIGINT UNSIGNED NULL,
  actor_name VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_repair_notes_repair (repair_id, id),
  KEY ix_repair_notes_user (user_id),
  CONSTRAINT fk_repair_notes_repair FOREIGN KEY (repair_id) REFERENCES repair_requests (id) ON DELETE RESTRICT,
  CONSTRAINT fk_repair_notes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Inspection notes. Only staff see them';

CREATE TABLE repair_quotes (
  repair_id BIGINT UNSIGNED NOT NULL,
  status ENUM('draft', 'sent') NOT NULL DEFAULT 'draft',
  note VARCHAR(500) NOT NULL DEFAULT '',
  sent_at DATETIME NULL,
  replied_at DATETIME NULL,
  reply_channel VARCHAR(40) NULL,
  reply_recorded_by VARCHAR(160) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (repair_id),
  CONSTRAINT fk_repair_quotes_repair FOREIGN KEY (repair_id) REFERENCES repair_requests (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repair_quote_items (
  repair_id BIGINT UNSIGNED NOT NULL,
  position TINYINT UNSIGNED NOT NULL,
  description VARCHAR(160) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (repair_id, position),
  CONSTRAINT fk_repair_quote_items_quote FOREIGN KEY (repair_id) REFERENCES repair_quotes (repair_id) ON DELETE CASCADE,
  CONSTRAINT ck_repair_quote_items_amount CHECK (amount > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE repair_attachments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  repair_id BIGINT UNSIGNED NOT NULL,
  file_name VARCHAR(80) NOT NULL COMMENT 'Random name in private storage, outside the web root',
  mime_type VARCHAR(40) NOT NULL,
  bytes INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_repair_attachments_file (file_name),
  KEY ix_repair_attachments_repair (repair_id),
  CONSTRAINT fk_repair_attachments_repair FOREIGN KEY (repair_id) REFERENCES repair_requests (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0006', '0006_repairs', '477041b9280d3af4e35acdfded623f40a80ca4ce498df7b0001e63fa1101e783');

-- ---------- 0007_website_and_audit ----------

-- Website content, settings and the audit log.
-- JSON is stored as LONGTEXT because MySQL's JSON type reorders keys.

CREATE TABLE settings (
  name VARCHAR(80) NOT NULL COMMENT 'content.* documents, store.* and inventory.* settings',
  value LONGTEXT NULL COMMENT 'JSON. For content.*: the published version. NULL: the website uses its built-in text',
  draft LONGTEXT NULL COMMENT 'JSON. Unpublished changes of a content.* document',
  version INT UNSIGNED NOT NULL DEFAULT 1,
  updated_by BIGINT UNSIGNED NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  published_by BIGINT UNSIGNED NULL,
  published_at DATETIME NULL,
  PRIMARY KEY (name),
  KEY ix_settings_updated_by (updated_by),
  KEY ix_settings_published_by (published_by),
  CONSTRAINT fk_settings_updated_by FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT fk_settings_published_by FOREIGN KEY (published_by) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE homepage_sections (
  stage ENUM('draft', 'published') NOT NULL,
  position SMALLINT UNSIGNED NOT NULL,
  section_key VARCHAR(60) NOT NULL,
  type VARCHAR(40) NOT NULL,
  tone VARCHAR(10) NULL,
  is_enabled TINYINT(1) NOT NULL DEFAULT 0,
  content LONGTEXT NOT NULL COMMENT 'JSON with the fields of SECTION_TYPES (config/content.js)',
  PRIMARY KEY (stage, position),
  UNIQUE KEY uq_homepage_sections_key (stage, section_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Version and authors are on the settings row content.homepage';

CREATE TABLE notification_reads (
  user_id BIGINT UNSIGNED NOT NULL,
  notification_key VARCHAR(80) NOT NULL,
  read_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, notification_key),
  CONSTRAINT fk_notification_reads_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE audit_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NULL COMMENT 'NULL: the command line',
  actor_name VARCHAR(160) NOT NULL,
  actor_role VARCHAR(160) NOT NULL,
  action VARCHAR(60) NOT NULL,
  target_type VARCHAR(30) NOT NULL,
  target_id VARCHAR(80) NOT NULL,
  summary VARCHAR(500) NOT NULL,
  reason VARCHAR(600) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_audit_logs_target (target_type, target_id, id),
  KEY ix_audit_logs_user (user_id, id),
  KEY ix_audit_logs_created (created_at),
  CONSTRAINT fk_audit_logs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Append only. Do not give the application account UPDATE or DELETE here';

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0007', '0007_website_and_audit', 'e1bb0f9191eb85c2f898543939d9cf38fda08d07accc662ea8283d0b2b070280');

-- ---------- 0008_reference_data ----------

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

INSERT INTO schema_migrations (version, name, checksum) VALUES ('0008', '0008_reference_data', '29a558efb3c0c38daac4b22ba20d3e2a464b79d713f25d469c1cb837e9f42107');
