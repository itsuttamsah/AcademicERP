-- =====================================================================
-- Academic ERP — Baseline Schema (from live database structure export)
-- =====================================================================
-- Source: full phpMyAdmin structure-only export (school.sql), no data.
-- This is the authoritative schema — it supersedes any earlier ad-hoc
-- migration files for tables it also defines.
--
-- Safe to re-run: every table uses CREATE TABLE IF NOT EXISTS. Foreign
-- key checks are disabled for the duration of each file so tables can
-- be created without worrying about creation order.
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Domain: fees


-- ---------------------------------------------------------------------
-- Table: class_fee_mappings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `class_fee_mappings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `class_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `academic_year_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_class_fee` (`class_id`,`fee_item_id`,`academic_year_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `class_fee_mappings_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `class_fee_mappings_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_discount_class_mapping
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_discount_class_mapping` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `discount_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `discount_id` (`discount_id`),
  KEY `class_id` (`class_id`),
  CONSTRAINT `fee_discount_class_mapping_ibfk_1` FOREIGN KEY (`discount_id`) REFERENCES `fee_discount_master` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_discount_class_mapping_ibfk_2` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_discount_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_discount_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `discount_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  `discount_percent` decimal(5,2) DEFAULT 0.00,
  `discount_amount` decimal(10,2) DEFAULT 0.00,
  `custom_month` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `discount_id` (`discount_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `fee_discount_items_ibfk_1` FOREIGN KEY (`discount_id`) REFERENCES `fee_discount_master` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_discount_items_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_discount_master
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_discount_master` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `code` varchar(50) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_discount_student_mapping
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_discount_student_mapping` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `discount_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `discount_id` (`discount_id`),
  KEY `student_id` (`student_id`),
  CONSTRAINT `fee_discount_student_mapping_ibfk_1` FOREIGN KEY (`discount_id`) REFERENCES `fee_discount_master` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_discount_student_mapping_ibfk_2` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_discount_student_remarks
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_discount_student_remarks` (
  `student_id` int(11) NOT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`student_id`),
  CONSTRAINT `fee_discount_student_remarks_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_exemption_categories
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_exemption_categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `is_full_waiver` tinyint(1) NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_exemption_rules
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_exemption_rules` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exemption_category_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_category_item` (`exemption_category_id`,`fee_item_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `fee_exemption_rules_ibfk_1` FOREIGN KEY (`exemption_category_id`) REFERENCES `fee_exemption_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_exemption_rules_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_fine_general_settings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_fine_general_settings` (
  `setting_key` varchar(255) NOT NULL,
  `setting_value` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_fine_master
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_fine_master` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `fine_type` enum('Flat','PerDay','Percentage') NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_item_group_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_item_group_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `group_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_group_item` (`group_id`,`fee_item_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `fee_item_group_items_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `fee_item_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_item_group_items_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_item_groups
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_item_groups` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `group_type` enum('inclusion','exclusion','full_waiver') NOT NULL DEFAULT 'exclusion',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `fee_head_name` varchar(255) NOT NULL,
  `print_name` varchar(255) DEFAULT NULL,
  `code` varchar(100) DEFAULT NULL,
  `head_for` varchar(100) DEFAULT 'General Fees',
  `ledger_tag` varchar(100) DEFAULT NULL,
  `product_tag` varchar(100) DEFAULT NULL,
  `apply_tax` tinyint(1) NOT NULL DEFAULT 0,
  `tax_rate` decimal(10,2) DEFAULT NULL,
  `order_no` int(11) NOT NULL DEFAULT 1,
  `one_time` tinyint(1) NOT NULL DEFAULT 0,
  `new_students` tinyint(1) NOT NULL DEFAULT 0,
  `old_students` tinyint(1) NOT NULL DEFAULT 0,
  `hostel_only` tinyint(1) NOT NULL DEFAULT 0,
  `transport_only` tinyint(1) NOT NULL DEFAULT 0,
  `fixed_student` tinyint(1) NOT NULL DEFAULT 0,
  `is_extra_fee` tinyint(1) NOT NULL DEFAULT 0,
  `security_deposit` tinyint(1) NOT NULL DEFAULT 0,
  `scholarship_applicable` tinyint(1) NOT NULL DEFAULT 0,
  `apply_fine` tinyint(1) NOT NULL DEFAULT 0,
  `not_applicable_hostel` tinyint(1) NOT NULL DEFAULT 0,
  `not_applicable_transport` tinyint(1) NOT NULL DEFAULT 0,
  `all_months` tinyint(1) NOT NULL DEFAULT 0,
  `selected_months` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`selected_months`)),
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_fee_items_order_no` (`order_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: fee_ledger_codes
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_ledger_codes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `code` varchar(20) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_fee_ledger_codes_name` (`name`),
  UNIQUE KEY `uq_fee_ledger_codes_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: fee_range_fine_intervals
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_range_fine_intervals` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `setting_id` int(11) NOT NULL,
  `days_from` int(11) NOT NULL,
  `days_to` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `setting_id` (`setting_id`),
  CONSTRAINT `fee_range_fine_intervals_ibfk_1` FOREIGN KEY (`setting_id`) REFERENCES `fee_range_fine_settings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_range_fine_settings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_range_fine_settings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `class_id` int(11) NOT NULL,
  `skip_days` int(11) DEFAULT 0,
  `fine_basis` enum('Amount','Percentage') DEFAULT 'Amount',
  `fine_frequency` enum('Each Month','One Time') DEFAULT 'Each Month',
  `fine_value` decimal(10,2) DEFAULT 0.00,
  `rebate_basis` enum('Amount','Percentage') DEFAULT 'Amount',
  `rebate_frequency` enum('Each Month','One Time') DEFAULT 'Each Month',
  `rebate_value` decimal(10,2) DEFAULT 0.00,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_class_fine` (`class_id`),
  CONSTRAINT `fee_range_fine_settings_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_student_fines
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_student_fines` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `fine_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL,
  `applied_date` date NOT NULL,
  `remarks` text DEFAULT NULL,
  `status` enum('unpaid','paid','waived') DEFAULT 'unpaid',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `student_id` (`student_id`),
  KEY `fine_id` (`fine_id`),
  CONSTRAINT `fee_student_fines_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_student_fines_ibfk_2` FOREIGN KEY (`fine_id`) REFERENCES `fee_fine_master` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_waiver_allowed_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_waiver_allowed_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `category_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `category_id` (`category_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `fee_waiver_allowed_items_ibfk_1` FOREIGN KEY (`category_id`) REFERENCES `fee_waiver_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_waiver_allowed_items_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_waiver_applications
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_waiver_applications` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `category_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  `waiver_type` enum('percentage','amount') NOT NULL,
  `waiver_value` decimal(10,2) NOT NULL,
  `applied_month` varchar(50) DEFAULT 'All',
  `status` enum('pending','approved','rejected') DEFAULT 'pending',
  `remarks` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `student_id` (`student_id`),
  KEY `category_id` (`category_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `fee_waiver_applications_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_waiver_applications_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `fee_waiver_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fee_waiver_applications_ibfk_3` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: fee_waiver_categories
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `fee_waiver_categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `code` varchar(100) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_bill_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_bill_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `bill_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  `amount` decimal(10,2) DEFAULT 0.00,
  `discount` decimal(10,2) DEFAULT 0.00,
  `net_amount` decimal(10,2) DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `bill_id` (`bill_id`),
  KEY `fee_item_id` (`fee_item_id`),
  CONSTRAINT `student_bill_items_ibfk_1` FOREIGN KEY (`bill_id`) REFERENCES `student_bills` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_bill_items_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_bills
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_bills` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `academic_year` varchar(20) NOT NULL,
  `bill_no` varchar(50) NOT NULL,
  `billing_month` int(11) DEFAULT NULL,
  `bill_date` varchar(20) NOT NULL,
  `due_date` varchar(20) NOT NULL,
  `previous_balance` decimal(10,2) DEFAULT 0.00,
  `current_fee` decimal(10,2) DEFAULT 0.00,
  `discount_amount` decimal(10,2) DEFAULT 0.00,
  `fine_amount` decimal(10,2) DEFAULT 0.00,
  `net_payable` decimal(10,2) DEFAULT 0.00,
  `status` enum('unpaid','partial','paid','cancelled') DEFAULT 'unpaid',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_by` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `bill_no` (`bill_no`),
  KEY `student_id` (`student_id`),
  CONSTRAINT `student_bills_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_fee_item_groups
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_fee_item_groups` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `group_id` int(11) NOT NULL,
  `academic_year_id` int(11) NOT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_student_group_year` (`student_id`,`group_id`,`academic_year_id`),
  KEY `group_id` (`group_id`),
  KEY `academic_year_id` (`academic_year_id`),
  CONSTRAINT `student_fee_item_groups_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_fee_item_groups_ibfk_2` FOREIGN KEY (`group_id`) REFERENCES `fee_item_groups` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_fee_item_groups_ibfk_3` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_fee_mappings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_fee_mappings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `fee_item_id` int(11) NOT NULL,
  `academic_year_id` int(11) NOT NULL,
  `amount` decimal(10,2) NOT NULL DEFAULT 0.00,
  `is_waived` tinyint(1) NOT NULL DEFAULT 0,
  `reason` varchar(255) DEFAULT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_student_fee_year` (`student_id`,`fee_item_id`,`academic_year_id`),
  KEY `fee_item_id` (`fee_item_id`),
  KEY `academic_year_id` (`academic_year_id`),
  CONSTRAINT `student_fee_mappings_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_fee_mappings_ibfk_2` FOREIGN KEY (`fee_item_id`) REFERENCES `fee_items` (`id`),
  CONSTRAINT `student_fee_mappings_ibfk_3` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_opening_balances
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_opening_balances` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `fee_item_id` int(11) DEFAULT NULL,
  `opening_amount` decimal(12,2) NOT NULL DEFAULT 0.00,
  `opening_date` varchar(20) DEFAULT NULL,
  `academic_year` varchar(20) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `entered_by` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_fee_item_date` (`student_id`,`fee_item_id`),
  KEY `idx_student_id` (`student_id`),
  KEY `idx_fee_item_id` (`fee_item_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
