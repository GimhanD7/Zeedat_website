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
