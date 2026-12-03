-- =====================================================================
-- Remove legacy discount assignment tables
-- =====================================================================
-- 0029 introduced the canonical year-scoped assignment model. These tables
-- are no longer used by the API or fee calculation service.

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS fee_discount_class_mapping;
DROP TABLE IF EXISTS fee_discount_student_mapping;
DROP TABLE IF EXISTS fee_discount_student_remarks;
SET FOREIGN_KEY_CHECKS = 1;
