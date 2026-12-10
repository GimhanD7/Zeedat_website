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
