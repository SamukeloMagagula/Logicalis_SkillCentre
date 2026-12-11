-- SkillCentre — full MariaDB schema (single source of truth).
--
-- Fresh install:   mysql -u root -p < db/schema.sql
-- Existing DB:     the same command is safe — every statement uses
--                  IF NOT EXISTS, so re-running it changes nothing.
--
-- Add new tables or columns directly here. Keep every statement
-- idempotent (CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS,
-- CREATE INDEX IF NOT EXISTS) so this file stays safe to replay on
-- any environment.

CREATE DATABASE IF NOT EXISTS skillcentre
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_unicode_ci;

USE skillcentre;

CREATE TABLE IF NOT EXISTS users (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username        VARCHAR(64)  NOT NULL UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at   DATETIME     NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS login_attempts (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  username        VARCHAR(64)  NOT NULL,
  ip_address      VARCHAR(45)  NOT NULL,
  attempted_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  succeeded       TINYINT(1)   NOT NULL DEFAULT 0,
  INDEX idx_login_attempts_lookup (username, ip_address, attempted_at),
  INDEX idx_login_attempts_cleanup (attempted_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS people (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name            VARCHAR(128) NOT NULL,
  department      VARCHAR(64)  NULL,
  title           VARCHAR(128) NULL,
  office          VARCHAR(64)  NULL,
  manager         VARCHAR(64)  NULL,
  email           VARCHAR(128) NULL,
  kpi_target      INT UNSIGNED NOT NULL DEFAULT 4,
  kpi_start       DATE         NULL,
  kpi_deadline    DATE         NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_people_department (department),
  INDEX idx_people_name       (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS audit_log (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NULL,
  username      VARCHAR(64)  NULL,
  action        VARCHAR(64)  NOT NULL,
  entity        VARCHAR(32)  NULL,
  entity_id     INT UNSIGNED NULL,
  detail        VARCHAR(255) NULL,
  ip            VARCHAR(45)  NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_created (created_at),
  INDEX idx_audit_user    (user_id),
  INDEX idx_audit_action  (action)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS certs (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  person_id       INT UNSIGNED NOT NULL,
  name            VARCHAR(128) NOT NULL,
  vendor          VARCHAR(64)  NULL,
  status          VARCHAR(32)  NOT NULL DEFAULT 'Studying',
  passed_date     DATE         NULL,
  expiry_date     DATE         NULL,
  exam_date       DATE         NULL,
  notes           TEXT         NULL,
  price           DECIMAL(10,2) NULL,
  currency        CHAR(3)      NOT NULL DEFAULT 'ZAR',
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_certs_person FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
  INDEX idx_certs_person  (person_id),
  INDEX idx_certs_status  (status),
  INDEX idx_certs_expiry  (expiry_date),
  INDEX idx_certs_vendor  (vendor)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS qualifications (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  person_id         INT UNSIGNED NOT NULL,
  institution       VARCHAR(160) NOT NULL,
  qualification     VARCHAR(160) NOT NULL,
  field_of_study    VARCHAR(160) NULL,
  qualification_type VARCHAR(64) NULL,
  year_started      SMALLINT UNSIGNED NULL,
  year_completed    SMALLINT UNSIGNED NULL,
  status            VARCHAR(32)  NOT NULL DEFAULT 'Completed',
  notes             TEXT         NULL,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_qualifications_person FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
  INDEX idx_qualifications_person (person_id),
  INDEX idx_qualifications_type   (qualification_type),
  INDEX idx_qualifications_inst   (institution)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS roadmaps (
  id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  person_id       INT UNSIGNED NOT NULL UNIQUE,
  target_role     VARCHAR(128) NULL,
  target_timeline VARCHAR(16)  NULL,
  vendor_focus    VARCHAR(64)  NULL,
  steps           JSON         NULL,
  notes           TEXT         NULL,
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_roadmaps_person FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
  INDEX idx_roadmaps_role (target_role)
) ENGINE=InnoDB;
