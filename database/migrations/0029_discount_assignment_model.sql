-- =====================================================================
-- Discount assignment model
-- =====================================================================
-- Canonical year-scoped assignments for Discount Master Wise and
-- Student Wise overrides. Legacy discount tables remain intact so existing
-- data can be migrated and read during the transition.

CREATE TABLE IF NOT EXISTS fee_discount_student_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  academic_year_id INT NOT NULL,
  student_id INT NOT NULL,
  discount_id INT NOT NULL,
  remarks VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_discount_student_year (academic_year_id, student_id, discount_id),
  KEY idx_discount_assignment_student (student_id, academic_year_id),
  KEY idx_discount_assignment_discount (discount_id),
  CONSTRAINT fk_discount_assignment_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
  CONSTRAINT fk_discount_assignment_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_discount_assignment_discount FOREIGN KEY (discount_id) REFERENCES fee_discount_master(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS fee_discount_student_overrides (
  id INT AUTO_INCREMENT PRIMARY KEY,
  academic_year_id INT NOT NULL,
  student_id INT NOT NULL,
  fee_item_id INT NOT NULL,
  discount_percent DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  selected_months JSON DEFAULT NULL,
  remarks VARCHAR(255) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_discount_override_item (academic_year_id, student_id, fee_item_id),
  KEY idx_discount_override_student (student_id, academic_year_id),
  CONSTRAINT fk_discount_override_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE,
  CONSTRAINT fk_discount_override_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_discount_override_item FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

SET @has_custom_months = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'fee_discount_items'
    AND COLUMN_NAME = 'custom_months'
);
SET @add_custom_months = IF(
  @has_custom_months = 0,
  'ALTER TABLE fee_discount_items ADD COLUMN custom_months JSON DEFAULT NULL AFTER custom_month',
  'SELECT 1'
);
PREPARE add_custom_months_stmt FROM @add_custom_months;
EXECUTE add_custom_months_stmt;
DEALLOCATE PREPARE add_custom_months_stmt;
