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

-- Domain: academic


-- ---------------------------------------------------------------------
-- Table: academic_setup_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `academic_setup_config` (
  `id` int(11) NOT NULL DEFAULT 1,
  `config_json` longtext NOT NULL,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: academic_years
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `academic_years` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `year_name` varchar(100) NOT NULL,
  `start_date` varchar(50) DEFAULT NULL,
  `end_date` varchar(50) DEFAULT NULL,
  `start_month` varchar(50) DEFAULT NULL,
  `end_month` varchar(50) DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 0,
  `is_closed` tinyint(1) NOT NULL DEFAULT 0,
  `closed_at` timestamp NULL DEFAULT NULL,
  `closed_by` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `order_no` int(11) DEFAULT 0,
  `fiscal_year` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `year_name` (`year_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: boards
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `boards` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `board_name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `order_no` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `board_name` (`board_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: classes
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `classes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `academic_year_id` int(11) DEFAULT NULL,
  `board_id` int(11) DEFAULT NULL,
  `start_month` varchar(50) DEFAULT NULL,
  `end_month` varchar(50) DEFAULT NULL,
  `is_passout` tinyint(1) DEFAULT 0,
  `active_fee_mapping` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  KEY `academic_year_id` (`academic_year_id`),
  KEY `board_id` (`board_id`),
  CONSTRAINT `classes_ibfk_1` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`),
  CONSTRAINT `classes_ibfk_2` FOREIGN KEY (`board_id`) REFERENCES `boards` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: sections
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `sections` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `order_no` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: class_sections
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `class_sections` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_class_section` (`class_id`,`section_id`),
  KEY `section_id` (`section_id`),
  CONSTRAINT `class_sections_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`) ON DELETE CASCADE,
  CONSTRAINT `class_sections_ibfk_2` FOREIGN KEY (`section_id`) REFERENCES `sections` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: generic_categories
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `generic_categories` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `category_group` varchar(100) NOT NULL,
  `category_type` varchar(100) NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `parent_name` varchar(255) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_category_name_per_type` (`category_type`,`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: subjects
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `subjects` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `subject_name` varchar(150) NOT NULL,
  `subject_code` varchar(50) DEFAULT NULL,
  `code_th` varchar(50) DEFAULT NULL,
  `code_pr` varchar(50) DEFAULT NULL,
  `is_eca` tinyint(1) DEFAULT 0,
  `color` varchar(20) DEFAULT '#009cb8',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: subject_mappings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `subject_mappings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `class_name` varchar(100) NOT NULL,
  `section_name` varchar(100) NOT NULL,
  `subject_name` varchar(150) NOT NULL,
  `paper_type` varchar(20) DEFAULT 'TH',
  `code_th` varchar(50) DEFAULT NULL,
  `code_pr` varchar(50) DEFAULT NULL,
  `ch_th` int(11) DEFAULT 0,
  `ch_pr` int(11) DEFAULT 0,
  `is_optional` tinyint(1) DEFAULT 0,
  `is_extra` tinyint(1) DEFAULT 0,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
