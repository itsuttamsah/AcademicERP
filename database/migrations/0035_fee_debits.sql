-- =====================================================================
-- Migration 0035: Month-scoped student fee debit allocations
-- =====================================================================

CREATE TABLE IF NOT EXISTS fee_debits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  fee_item_id INT NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  billing_month TINYINT NOT NULL,
  rate DECIMAL(12,2) NOT NULL DEFAULT 0,
  discount_percent DECIMAL(10,2) NOT NULL DEFAULT 0,
  discount_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  remarks VARCHAR(500) DEFAULT NULL,
  created_by INT DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_fee_debit_period (student_id, fee_item_id, academic_year, billing_month),
  KEY idx_fee_debit_student (student_id),
  KEY idx_fee_debit_item (fee_item_id),
  CONSTRAINT fk_fee_debit_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_fee_debit_item FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
