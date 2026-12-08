-- University / academic qualifications per person.
-- A person can hold multiple qualifications (BSc + Honours + MSc, etc).
USE skillcentre;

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
