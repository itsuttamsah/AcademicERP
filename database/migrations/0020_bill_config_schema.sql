-- =====================================================================
-- Academic ERP — Bill Setup Config Schema
-- =====================================================================
-- Stores the configuration for the Bill Config tab (singleton row).
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE IF NOT EXISTS `bill_setup_config` (
  `id` INT(11) NOT NULL DEFAULT 1,
  `config_json` LONGTEXT NOT NULL,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Insert default empty JSON so updates can work
INSERT IGNORE INTO `bill_setup_config` (`id`, `config_json`) VALUES (1, '{}');

SET FOREIGN_KEY_CHECKS = 1;
