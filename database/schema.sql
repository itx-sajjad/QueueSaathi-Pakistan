-- =====================================================================
-- QueueSaathi Pakistan - MySQL 8 schema
-- Usage:  mysql -u root -p queuesaathi < database/schema.sql
-- (create the database first: CREATE DATABASE queuesaathi CHARACTER SET utf8mb4;)
-- WARNING: this script DROPS and recreates all tables.
-- =====================================================================
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS listing_reports, recovery_requests, audit_logs, notifications, token_events,
  tokens, queue_counters, counters, business_hours, services, organisation_members, service_documents,
  branches, organisations, areas, categories, users;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  phone         VARCHAR(20)  NULL,
  password_hash VARCHAR(100) NOT NULL,
  role          ENUM('CUSTOMER','BUSINESS_OWNER','COUNTER_STAFF','ORG_ADMIN','SUPER_ADMIN') NOT NULL DEFAULT 'CUSTOMER',
  status        ENUM('ACTIVE','SUSPENDED') NOT NULL DEFAULT 'ACTIVE',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_role_status (role, status)
) ENGINE=InnoDB;

CREATE TABLE categories (
  id   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(60) NOT NULL,
  slug VARCHAR(60) NOT NULL,
  icon VARCHAR(30) NOT NULL DEFAULT 'building',
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE=InnoDB;

-- Manual city/area selection (centre point used when GPS is not available)
CREATE TABLE areas (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  city      VARCHAR(60) NOT NULL,
  name      VARCHAR(80) NOT NULL,
  latitude  DECIMAL(9,6) NOT NULL,
  longitude DECIMAL(9,6) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_areas_city_name (city, name),
  CONSTRAINT chk_areas_lat CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_areas_lng CHECK (longitude BETWEEN -180 AND 180)
) ENGINE=InnoDB;

-- "Businesses" = organisations. Verification state lives here.
CREATE TABLE organisations (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  owner_id            INT UNSIGNED NOT NULL,
  category_id         INT UNSIGNED NOT NULL,
  name                VARCHAR(150) NOT NULL,
  description         TEXT NULL,
  phone               VARCHAR(20) NULL,
  email               VARCHAR(150) NULL,
  website             VARCHAR(200) NULL,
  is_government       TINYINT(1) NOT NULL DEFAULT 0,
  is_demo             TINYINT(1) NOT NULL DEFAULT 0,
  verification_status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  rejection_reason    VARCHAR(500) NULL,
  reviewed_by         INT UNSIGNED NULL,
  reviewed_at         TIMESTAMP NULL,
  is_active           TINYINT(1) NOT NULL DEFAULT 1,
  created_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_org_status_active (verification_status, is_active),
  KEY idx_org_category (category_id),
  KEY idx_org_owner (owner_id),
  CONSTRAINT fk_org_owner    FOREIGN KEY (owner_id)    REFERENCES users (id),
  CONSTRAINT fk_org_category FOREIGN KEY (category_id) REFERENCES categories (id),
  CONSTRAINT fk_org_reviewer FOREIGN KEY (reviewed_by) REFERENCES users (id)
) ENGINE=InnoDB;

-- Verification documents (metadata/reference only - no file upload in this version)
CREATE TABLE service_documents (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organisation_id INT UNSIGNED NOT NULL,
  doc_type        VARCHAR(60) NOT NULL,
  title           VARCHAR(150) NOT NULL,
  reference       VARCHAR(300) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_docs_org (organisation_id),
  CONSTRAINT fk_docs_org FOREIGN KEY (organisation_id) REFERENCES organisations (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE branches (
  id                      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organisation_id         INT UNSIGNED NOT NULL,
  name                    VARCHAR(120) NOT NULL,
  city                    VARCHAR(60) NOT NULL,
  area                    VARCHAR(80) NOT NULL,
  address                 VARCHAR(250) NOT NULL,
  phone                   VARCHAR(20) NULL,
  latitude                DECIMAL(9,6) NULL,
  longitude               DECIMAL(9,6) NULL,
  online_booking_enabled  TINYINT(1) NOT NULL DEFAULT 1,
  is_active               TINYINT(1) NOT NULL DEFAULT 1,
  created_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_branch_org (organisation_id),
  KEY idx_branch_city_area (city, area),
  KEY idx_branch_coords (latitude, longitude),
  CONSTRAINT fk_branch_org FOREIGN KEY (organisation_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT chk_branch_lat CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_branch_lng CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),
  CONSTRAINT chk_branch_coords_pair CHECK ((latitude IS NULL) = (longitude IS NULL))
) ENGINE=InnoDB;

CREATE TABLE business_hours (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id   INT UNSIGNED NOT NULL,
  day_of_week TINYINT UNSIGNED NOT NULL COMMENT '0=Sunday ... 6=Saturday',
  opens_at    TIME NULL,
  closes_at   TIME NULL,
  is_closed   TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_hours_branch_day (branch_id, day_of_week),
  CONSTRAINT fk_hours_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE CASCADE,
  CONSTRAINT chk_hours_dow CHECK (day_of_week BETWEEN 0 AND 6)
) ENGINE=InnoDB;

CREATE TABLE services (
  id                     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organisation_id        INT UNSIGNED NOT NULL,
  branch_id              INT UNSIGNED NOT NULL,
  name                   VARCHAR(120) NOT NULL,
  description            VARCHAR(500) NULL,
  code_prefix            VARCHAR(4) NOT NULL DEFAULT 'T',
  avg_service_minutes    SMALLINT UNSIGNED NULL COMMENT 'Provider-configured average; NULL = unknown',
  max_tokens_per_day     SMALLINT UNSIGNED NOT NULL DEFAULT 100,
  online_booking_enabled TINYINT(1) NOT NULL DEFAULT 1,
  is_active              TINYINT(1) NOT NULL DEFAULT 1,
  created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_services_branch (branch_id, is_active),
  KEY idx_services_org (organisation_id),
  CONSTRAINT fk_services_org    FOREIGN KEY (organisation_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_services_branch FOREIGN KEY (branch_id)       REFERENCES branches (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE counters (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  branch_id INT UNSIGNED NOT NULL,
  name      VARCHAR(60) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (id),
  UNIQUE KEY uq_counter_branch_name (branch_id, name),
  CONSTRAINT fk_counter_branch FOREIGN KEY (branch_id) REFERENCES branches (id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Staff / admins / owner belonging to an organisation (organisation-level isolation)
CREATE TABLE organisation_members (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organisation_id INT UNSIGNED NOT NULL,
  user_id         INT UNSIGNED NOT NULL,
  member_role     ENUM('OWNER','ORG_ADMIN','COUNTER_STAFF') NOT NULL,
  branch_id       INT UNSIGNED NULL COMMENT 'COUNTER_STAFF: branch they are assigned to',
  counter_id      INT UNSIGNED NULL COMMENT 'COUNTER_STAFF: default counter',
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_member_org_user (organisation_id, user_id),
  KEY idx_member_user (user_id),
  CONSTRAINT fk_member_org     FOREIGN KEY (organisation_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_user    FOREIGN KEY (user_id)         REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_member_branch  FOREIGN KEY (branch_id)       REFERENCES branches (id) ON DELETE SET NULL,
  CONSTRAINT fk_member_counter FOREIGN KEY (counter_id)      REFERENCES counters (id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- One row per (service, day). Locked with SELECT ... FOR UPDATE to hand out queue numbers safely.
CREATE TABLE queue_counters (
  service_id  INT UNSIGNED NOT NULL,
  queue_date  DATE NOT NULL,
  last_number INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (service_id, queue_date),
  CONSTRAINT fk_qc_service FOREIGN KEY (service_id) REFERENCES services (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE tokens (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_code      VARCHAR(20) NOT NULL,
  customer_id     INT UNSIGNED NOT NULL,
  organisation_id INT UNSIGNED NOT NULL,
  branch_id       INT UNSIGNED NOT NULL,
  service_id      INT UNSIGNED NOT NULL,
  counter_id      INT UNSIGNED NULL,
  queue_date      DATE NOT NULL,
  queue_number    INT UNSIGNED NOT NULL,
  status          ENUM('WAITING','CALLED','SERVING','COMPLETED','CANCELLED','NO_SHOW') NOT NULL DEFAULT 'WAITING',
  booked_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  called_at       TIMESTAMP NULL,
  serving_at      TIMESTAMP NULL,
  completed_at    TIMESTAMP NULL,
  cancelled_at    TIMESTAMP NULL,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_token_code (token_code),
  UNIQUE KEY uq_token_queue_number (service_id, queue_date, queue_number),   -- no duplicate queue numbers
  KEY idx_tokens_queue (branch_id, queue_date, status),
  KEY idx_tokens_service_day (service_id, queue_date, status),
  KEY idx_tokens_customer (customer_id, status),
  KEY idx_tokens_org_date (organisation_id, queue_date),
  CONSTRAINT fk_tokens_customer FOREIGN KEY (customer_id)     REFERENCES users (id),
  CONSTRAINT fk_tokens_org      FOREIGN KEY (organisation_id) REFERENCES organisations (id),
  CONSTRAINT fk_tokens_branch   FOREIGN KEY (branch_id)       REFERENCES branches (id),
  CONSTRAINT fk_tokens_service  FOREIGN KEY (service_id)      REFERENCES services (id),
  CONSTRAINT fk_tokens_counter  FOREIGN KEY (counter_id)      REFERENCES counters (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE token_events (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  token_id      INT UNSIGNED NOT NULL,
  from_status   VARCHAR(20) NULL,
  to_status     VARCHAR(20) NOT NULL,
  actor_user_id INT UNSIGNED NULL,
  counter_id    INT UNSIGNED NULL,
  note          VARCHAR(300) NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_events_token (token_id, created_at),
  CONSTRAINT fk_events_token FOREIGN KEY (token_id) REFERENCES tokens (id) ON DELETE CASCADE,
  CONSTRAINT fk_events_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  token_id   INT UNSIGNED NULL,
  title      VARCHAR(120) NOT NULL,
  message    VARCHAR(400) NOT NULL,
  is_read    TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notif_user (user_id, is_read, created_at),
  CONSTRAINT fk_notif_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  actor_user_id   INT UNSIGNED NULL,
  organisation_id INT UNSIGNED NULL,
  action          VARCHAR(60) NOT NULL,
  entity_type     VARCHAR(40) NOT NULL,
  entity_id       INT UNSIGNED NULL,
  details         JSON NULL,
  ip_address      VARCHAR(45) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_audit_actor (actor_user_id),
  KEY idx_audit_org (organisation_id, created_at),
  KEY idx_audit_action (action, created_at)
) ENGINE=InnoDB;

CREATE TABLE recovery_requests (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id    INT UNSIGNED NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used_at    TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_recovery_hash (token_hash),
  CONSTRAINT fk_recovery_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE listing_reports (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  organisation_id INT UNSIGNED NOT NULL,
  reporter_id     INT UNSIGNED NOT NULL,
  reason          VARCHAR(500) NOT NULL,
  status          ENUM('OPEN','RESOLVED','DISMISSED') NOT NULL DEFAULT 'OPEN',
  resolved_by     INT UNSIGNED NULL,
  resolution_note VARCHAR(300) NULL,
  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reports_status (status, created_at),
  CONSTRAINT fk_reports_org      FOREIGN KEY (organisation_id) REFERENCES organisations (id) ON DELETE CASCADE,
  CONSTRAINT fk_reports_reporter FOREIGN KEY (reporter_id)     REFERENCES users (id)
) ENGINE=InnoDB;
