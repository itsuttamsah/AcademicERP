CREATE TABLE IF NOT EXISTS miscellaneous_class_fee_mappings (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  class_id INT NOT NULL,
  fee_item_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  academic_year_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY idx_misc_class_fee_year (class_id, fee_item_id, academic_year_id),
  KEY idx_misc_fee_item (fee_item_id),
  CONSTRAINT fk_misc_class_fee_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_misc_class_fee_item FOREIGN KEY (fee_item_id) REFERENCES fee_items(id) ON DELETE CASCADE,
  CONSTRAINT fk_misc_class_fee_year FOREIGN KEY (academic_year_id) REFERENCES academic_years(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
