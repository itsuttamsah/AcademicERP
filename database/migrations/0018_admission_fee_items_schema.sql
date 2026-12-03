-- =====================================================================
-- Academic ERP — Admission Fee Items
-- =====================================================================
-- Stores which fee items should be automatically assigned to newly
-- enrolled students (e.g. Admission Fee, Security Deposit, ID Card).
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS admission_fee_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  fee_item_id INT NOT NULL,
  academic_year_id INT NOT NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY idx_item_year (fee_item_id, academic_year_id),
  FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE CASCADE,
  FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

SET FOREIGN_KEY_CHECKS = 1;
