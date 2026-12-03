-- =====================================================================
-- Migration 0034: Link range fine settings to a fine master and source bill
-- =====================================================================

ALTER TABLE fee_range_fine_settings
  ADD COLUMN fine_id INT DEFAULT NULL AFTER class_id,
  ADD KEY idx_range_fine_master (fine_id),
  ADD CONSTRAINT fk_range_fine_master FOREIGN KEY (fine_id) REFERENCES fee_fine_master(id) ON DELETE SET NULL;

ALTER TABLE fee_student_fines
  ADD COLUMN source_bill_id INT DEFAULT NULL AFTER fine_id,
  ADD KEY idx_student_fine_source_bill (source_bill_id),
  ADD UNIQUE KEY uq_student_fine_source_bill (student_id, source_bill_id, fine_id),
  ADD CONSTRAINT fk_student_fine_source_bill FOREIGN KEY (source_bill_id) REFERENCES student_bills(id) ON DELETE SET NULL;
