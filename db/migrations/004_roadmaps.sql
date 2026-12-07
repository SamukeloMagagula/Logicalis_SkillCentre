-- Career roadmap per person.
-- One active roadmap per person (unique person_id). Replace to update.
USE skillcentre;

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
