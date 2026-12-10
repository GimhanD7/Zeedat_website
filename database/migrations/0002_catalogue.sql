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
