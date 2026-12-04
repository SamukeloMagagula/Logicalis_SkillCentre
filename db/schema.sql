-- SkillCentre MariaDB schema
-- Run once: mysql -u root -p < db/schema.sql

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
  created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_certs_person FOREIGN KEY (person_id) REFERENCES people(id) ON DELETE CASCADE,
  INDEX idx_certs_person  (person_id),
  INDEX idx_certs_status  (status),
  INDEX idx_certs_expiry  (expiry_date),
  INDEX idx_certs_vendor  (vendor)
) ENGINE=InnoDB;
