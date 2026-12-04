-- Apply on an existing DB:  mysql -u root -p skillcentre < db/migrations/002_audit_log.sql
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
