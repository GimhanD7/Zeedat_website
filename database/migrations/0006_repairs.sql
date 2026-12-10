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
