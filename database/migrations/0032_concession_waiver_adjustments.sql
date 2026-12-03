-- =====================================================================
-- Migration 0032: Separate recurring concessions from bill-level waivers
-- Existing fee_waiver_applications rows remain valid and are treated as
-- recurring concessions by default.
-- =====================================================================

ALTER TABLE fee_waiver_applications
  ADD COLUMN adjustment_type ENUM('concession', 'waiver') NOT NULL DEFAULT 'concession' AFTER fee_item_id,
  ADD COLUMN academic_year VARCHAR(20) DEFAULT NULL AFTER applied_month,
  ADD COLUMN effective_from_month TINYINT UNSIGNED DEFAULT NULL AFTER academic_year,
  ADD COLUMN effective_to_month TINYINT UNSIGNED DEFAULT NULL AFTER effective_from_month,
  ADD COLUMN bill_id INT DEFAULT NULL AFTER effective_to_month,
  ADD COLUMN requested_by INT DEFAULT NULL AFTER remarks,
  ADD COLUMN approved_by INT DEFAULT NULL AFTER requested_by,
  ADD COLUMN approved_at TIMESTAMP NULL DEFAULT NULL AFTER approved_by,
  ADD COLUMN rejected_at TIMESTAMP NULL DEFAULT NULL AFTER approved_at,
  ADD KEY idx_waiver_application_scope (student_id, academic_year, adjustment_type, status),
  ADD KEY idx_waiver_application_bill (bill_id);

CREATE TABLE IF NOT EXISTS fee_bill_adjustments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bill_id INT NOT NULL,
  student_id INT NOT NULL,
  fee_item_id INT DEFAULT NULL,
  application_id INT DEFAULT NULL,
  adjustment_type ENUM('waiver', 'concession') NOT NULL DEFAULT 'waiver',
  amount DECIMAL(12,2) NOT NULL,
  reason VARCHAR(500) NOT NULL,
  posted_by INT DEFAULT NULL,
  posted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reversed_at TIMESTAMP NULL DEFAULT NULL,
  reversal_reason VARCHAR(500) DEFAULT NULL,
  INDEX idx_bill_adjustment_bill (bill_id),
  INDEX idx_bill_adjustment_student (student_id),
  INDEX idx_bill_adjustment_application (application_id),
  CONSTRAINT fk_bill_adjustment_bill FOREIGN KEY (bill_id) REFERENCES student_bills(id) ON DELETE CASCADE,
  CONSTRAINT fk_bill_adjustment_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_bill_adjustment_item FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE SET NULL,
  CONSTRAINT fk_bill_adjustment_application FOREIGN KEY (application_id) REFERENCES fee_waiver_applications(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
