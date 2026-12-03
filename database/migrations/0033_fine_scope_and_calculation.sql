-- =====================================================================
-- Migration 0033: Fine calculation scope and audit fields
-- Existing fine records remain valid with NULL academic_year/days_count.
-- =====================================================================

ALTER TABLE fee_student_fines
  ADD COLUMN academic_year VARCHAR(20) DEFAULT NULL AFTER fine_id,
  ADD COLUMN days_count INT UNSIGNED DEFAULT NULL AFTER amount,
  ADD COLUMN base_amount DECIMAL(10,2) DEFAULT NULL AFTER days_count,
  ADD COLUMN waived_by INT DEFAULT NULL AFTER status,
  ADD COLUMN waived_at TIMESTAMP NULL DEFAULT NULL AFTER waived_by,
  ADD COLUMN waiver_remarks VARCHAR(500) DEFAULT NULL AFTER waived_at,
  ADD COLUMN paid_at TIMESTAMP NULL DEFAULT NULL AFTER waiver_remarks,
  ADD KEY idx_student_fine_scope (student_id, academic_year, status);
