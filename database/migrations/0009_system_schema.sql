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

-- Domain: system


-- ---------------------------------------------------------------------
-- Table: activity_logs
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `activity_logs` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `action` varchar(255) NOT NULL,
  `module` varchar(100) DEFAULT 'general',
  `performed_by` varchar(100) DEFAULT 'admin',
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: app_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `app_config` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `role` varchar(50) NOT NULL,
  `feature_key` varchar(100) NOT NULL,
  `is_enabled` tinyint(1) DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_role_feature` (`role`,`feature_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: form_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `form_config` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `form_name` varchar(100) NOT NULL,
  `field_key` varchar(100) NOT NULL,
  `is_visible` tinyint(1) DEFAULT 1,
  `is_mandatory` tinyint(1) DEFAULT 0,
  `label_en` varchar(255) DEFAULT '',
  `section` varchar(100) DEFAULT '',
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `order_no` int(11) DEFAULT 0,
  `can_edit` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_form_field` (`form_name`,`field_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: menu_visibility
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `menu_visibility` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `menu_id` varchar(100) NOT NULL,
  `is_visible` tinyint(1) NOT NULL DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `menu_id` (`menu_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: notifications
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `message` text NOT NULL,
  `type` varchar(50) DEFAULT 'info',
  `is_read` tinyint(1) DEFAULT 0,
  `created_by` varchar(100) DEFAULT 'system',
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: school_events
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `school_events` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `title_np` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `event_date_bs` varchar(20) NOT NULL,
  `event_end_date_bs` varchar(20) DEFAULT NULL,
  `event_type` varchar(50) DEFAULT 'general',
  `color` varchar(20) DEFAULT '#0583ad',
  `is_holiday` tinyint(1) DEFAULT 0,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: school_info
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `school_info` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(255) DEFAULT NULL,
  `displayName` varchar(255) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `state` varchar(100) DEFAULT NULL,
  `country` varchar(100) DEFAULT 'Nepal',
  `zipCode` varchar(50) DEFAULT NULL,
  `registration_no` varchar(100) DEFAULT NULL,
  `reg_prefix` varchar(100) DEFAULT NULL,
  `reg_start` int(11) NOT NULL DEFAULT 1,
  `pan_vat` varchar(100) DEFAULT NULL,
  `phone` varchar(100) DEFAULT NULL,
  `faxNo` varchar(100) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `website` varchar(255) DEFAULT NULL,
  `apiUrl` varchar(255) DEFAULT NULL,
  `established_date` varchar(50) DEFAULT NULL,
  `affiliatedTo` varchar(255) DEFAULT NULL,
  `slogan` varchar(255) DEFAULT NULL,
  `logo` text DEFAULT NULL,
  `document_logo` text DEFAULT NULL,
  `banner` text DEFAULT NULL,
  `base_date_style` varchar(50) DEFAULT 'B.S.',
  `date_format` varchar(50) DEFAULT 'DD-MM-YYYY',
  `date_separator` varchar(10) DEFAULT '/',
  `print_preview_as` varchar(50) DEFAULT 'Modal Dialog',
  `no_of_copies` int(11) DEFAULT 1,
  `cancel_voucher_days` int(11) DEFAULT 0,
  `hide_page_header` varchar(10) DEFAULT 'No',
  `hide_page_footer` varchar(10) DEFAULT 'No',
  `hide_company_name` varchar(10) DEFAULT 'No',
  `hide_company_address` varchar(10) DEFAULT 'No',
  `hide_report_name` varchar(10) DEFAULT 'No',
  `hide_print_date` varchar(10) DEFAULT 'No',
  `hide_page_no` varchar(10) DEFAULT 'No',
  `store_list_state` varchar(10) DEFAULT 'No',
  `store_screen_capture` varchar(10) DEFAULT 'No',
  `print_date_with_time` varchar(10) DEFAULT 'Yes',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: security_settings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `security_settings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `inactivity_timeout` int(11) DEFAULT 15,
  `tab_close_timeout` int(11) DEFAULT 2,
  `logout_on_browser_close` tinyint(1) DEFAULT 1,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: shared_files
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `shared_files` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `category` varchar(100) DEFAULT 'Other',
  `original_filename` varchar(255) NOT NULL,
  `stored_filename` varchar(255) NOT NULL,
  `file_size` bigint(20) DEFAULT 0,
  `mime_type` varchar(120) DEFAULT NULL,
  `uploaded_by` int(11) DEFAULT NULL,
  `uploaded_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_uploaded_by` (`uploaded_by`),
  KEY `idx_category` (`category`),
  KEY `idx_uploaded_at` (`uploaded_at`),
  CONSTRAINT `fk_shared_files_user` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: sticky_notes
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `sticky_notes` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `note` text NOT NULL,
  `color` varchar(20) DEFAULT '#fef9c3',
  `is_done` tinyint(1) DEFAULT 0,
  `created_by` varchar(100) DEFAULT 'admin',
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: year_closing_log
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `year_closing_log` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `from_year_id` int(11) DEFAULT NULL,
  `to_year_id` int(11) DEFAULT NULL,
  `total_promoted` int(11) DEFAULT 0,
  `total_skipped` int(11) DEFAULT 0,
  `settings_json` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
