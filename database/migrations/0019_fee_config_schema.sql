-- =====================================================================
-- Academic ERP — Fee Setup & Voucher Types Schema
-- =====================================================================
-- Stores the configuration for the Fee Config tab (singleton row) and
-- standard accounting voucher types (lookup table).
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- 1. Singleton table for Fee Configuration
CREATE TABLE IF NOT EXISTS `fee_setup_config` (
  `id` INT(11) NOT NULL DEFAULT 1,
  `config_json` LONGTEXT NOT NULL,
  `updated_at` DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Insert default empty JSON so updates can work
INSERT IGNORE INTO `fee_setup_config` (`id`, `config_json`) VALUES (1, '{}');

-- 2. Lookup table for Voucher Types
CREATE TABLE IF NOT EXISTS `voucher_types` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL,
  `code` VARCHAR(10) NULL,
  `description` TEXT DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_voucher_type_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Insert standard accounting voucher types
INSERT IGNORE INTO `voucher_types` (`name`, `code`, `description`) VALUES 
  ('Receipt Voucher', 'RV', 'Used when fees are collected from students'),
  ('Payment Voucher', 'PV', 'Used when payments are made to parties'),
  ('Journal Voucher', 'JV', 'Used for internal accounting adjustments'),
  ('Debit Note Voucher', 'DNV', 'Used to record debit adjustments (e.g. extra charges)'),
  ('Credit Note Voucher', 'CNV', 'Used to record credit adjustments (e.g. refunds, concessions)'),
  ('Bill Voucher', 'BV', 'Used when a fee bill is generated for a student');

SET FOREIGN_KEY_CHECKS = 1;
