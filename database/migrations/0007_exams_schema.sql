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

-- Domain: exams


-- ---------------------------------------------------------------------
-- Table: exam_app_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_app_config` (
  `id` int(11) NOT NULL DEFAULT 1,
  `config_json` longtext NOT NULL,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_attendance
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `attendance_date` varchar(50) NOT NULL,
  `status` enum('P','A','L') NOT NULL DEFAULT 'P',
  `remarks` varchar(500) DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_student_date` (`exam_id`,`student_id`,`attendance_date`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_attendance_bulk
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_attendance_bulk` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `attendance_date` varchar(50) NOT NULL,
  `present_count` int(11) DEFAULT 0,
  `absent_count` int(11) DEFAULT 0,
  `total_students` int(11) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_bulk` (`exam_id`,`class_id`,`section_id`,`attendance_date`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_attendance_individual
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_attendance_individual` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `exam_date` date NOT NULL,
  `shift_id` int(11) DEFAULT NULL,
  `room_id` int(11) DEFAULT NULL,
  `student_id` int(11) NOT NULL,
  `status` enum('P','A') NOT NULL DEFAULT 'P',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_individual_att` (`exam_id`,`exam_date`,`shift_id`,`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_attendance_summary
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_attendance_summary` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `from_date` varchar(50) DEFAULT NULL,
  `to_date` varchar(50) DEFAULT NULL,
  `working_days` int(11) DEFAULT 0,
  `student_id` int(11) NOT NULL,
  `present_days` int(11) DEFAULT 0,
  `absent_days` int(11) DEFAULT 0,
  `remarks` varchar(500) DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_student_summary` (`exam_id`,`class_id`,`student_id`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_blocked_marksheets
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_blocked_marksheets` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `class_id` int(11) DEFAULT NULL,
  `section_id` int(11) DEFAULT NULL,
  `exam_id` int(11) DEFAULT NULL,
  `remarks` varchar(500) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_block` (`student_id`,`exam_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_comments
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_comments` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `comment_text` text NOT NULL,
  `category` varchar(100) DEFAULT 'General',
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_divisions
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_divisions` (
  `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `class_id` int(10) UNSIGNED DEFAULT NULL COMMENT 'NULL = applies to all classes',
  `name` varchar(100) NOT NULL,
  `description` text DEFAULT NULL,
  `min_percent` decimal(5,2) NOT NULL DEFAULT 0.00,
  `max_percent` decimal(5,2) NOT NULL DEFAULT 100.00,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_div_class` (`class_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: exam_grades
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_grades` (
  `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT,
  `class_id` int(10) UNSIGNED DEFAULT NULL COMMENT 'NULL = applies to all classes',
  `name` varchar(50) NOT NULL,
  `description` text DEFAULT NULL,
  `min_percent` decimal(5,2) NOT NULL DEFAULT 0.00,
  `max_percent` decimal(5,2) NOT NULL DEFAULT 100.00,
  `grade_point` decimal(4,2) NOT NULL DEFAULT 0.00,
  `subject_type` enum('Major','Minor') NOT NULL DEFAULT 'Major',
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_grade_class` (`class_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- Table: exam_period_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_period_config` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `class_id` int(11) DEFAULT 0,
  `start_date` date DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `holidays` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`holidays`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `exam_class_unique` (`exam_id`,`class_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_room_allocations
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_room_allocations` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `room_id` int(11) NOT NULL,
  `allocations` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`allocations`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_room_allocation` (`room_id`),
  CONSTRAINT `exam_room_allocations_ibfk_1` FOREIGN KEY (`room_id`) REFERENCES `exam_rooms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_room_details
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_room_details` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `shift_id` int(11) NOT NULL,
  `class_section_id` int(11) DEFAULT NULL,
  `room_id` int(11) DEFAULT NULL,
  `student_count` int(11) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_shift_class_room` (`exam_id`,`shift_id`,`class_section_id`,`room_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_rooms
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_rooms` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `shift_id` int(11) NOT NULL,
  `room_no` varchar(100) NOT NULL,
  `class_section_id` varchar(50) DEFAULT NULL,
  `layout_type` varchar(50) NOT NULL DEFAULT 'Left / Right',
  `rows_left` int(11) DEFAULT 0,
  `rows_right` int(11) DEFAULT 0,
  `rows_single` int(11) DEFAULT 0,
  `students_per_bench` int(11) DEFAULT 0,
  `capacity_blank` int(11) DEFAULT 0,
  `blank_classes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`blank_classes`)),
  `capacity` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `orientation_left` varchar(20) DEFAULT 'horizontal',
  `orientation_right` varchar(20) DEFAULT 'horizontal',
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_room_shift` (`exam_id`,`shift_id`,`room_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_schedules
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_schedules` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_type_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `subject_id` int(11) NOT NULL,
  `exam_date` date DEFAULT NULL,
  `shift_id` int(11) DEFAULT NULL,
  `start_time` varchar(20) DEFAULT NULL,
  `end_time` varchar(20) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_setup_config
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_setup_config` (
  `id` int(11) NOT NULL DEFAULT 1,
  `config_json` longtext NOT NULL,
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_shift_plans
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_shift_plans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) DEFAULT NULL,
  `shift_id` int(11) DEFAULT NULL,
  `class_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`class_ids`)),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_shifts
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_shifts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `start_time` varchar(20) DEFAULT NULL,
  `end_time` varchar(20) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `description` text DEFAULT NULL,
  `is_active` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_type_group_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_type_group_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `group_id` int(11) NOT NULL,
  `exam_type_id` int(11) DEFAULT NULL,
  `per_percent` decimal(5,2) DEFAULT 0.00,
  `display_name` varchar(150) DEFAULT NULL,
  `calc_attendance` tinyint(1) DEFAULT 0,
  `show_grading_sub` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `group_id` (`group_id`),
  CONSTRAINT `exam_type_group_items_ibfk_1` FOREIGN KEY (`group_id`) REFERENCES `exam_type_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_type_groups
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_type_groups` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `display_name` varchar(150) DEFAULT NULL,
  `current_exam_id` int(11) DEFAULT NULL,
  `result_date` varchar(50) DEFAULT NULL,
  `result_time` varchar(20) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `display_year_bs` varchar(10) DEFAULT NULL,
  `display_year_ad` varchar(10) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: exam_types
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `exam_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `display_name` varchar(150) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `result_date` varchar(50) DEFAULT NULL,
  `result_time` varchar(20) DEFAULT NULL,
  `classwise_result` tinyint(1) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `is_marks_published` tinyint(1) DEFAULT 0,
  `display_year_bs` varchar(10) DEFAULT NULL,
  `display_year_ad` varchar(10) DEFAULT NULL,
  `teacher_deadline_date` varchar(50) DEFAULT NULL,
  `teacher_deadline_time` varchar(20) DEFAULT NULL,
  `admin_deadline_date` varchar(50) DEFAULT NULL,
  `admin_deadline_time` varchar(20) DEFAULT NULL,
  `for_pre_student` tinyint(1) DEFAULT 0,
  `for_online_exam` tinyint(1) DEFAULT 0,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: mark_entries
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `mark_entries` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `master_id` int(11) NOT NULL,
  `setup_detail_id` int(11) NOT NULL,
  `obtain_th` decimal(6,2) DEFAULT NULL,
  `obtain_pr` decimal(6,2) DEFAULT NULL,
  `grace_th` decimal(6,2) DEFAULT NULL,
  `grace_pr` decimal(6,2) DEFAULT NULL,
  `is_absent_th` tinyint(1) NOT NULL DEFAULT 0,
  `is_absent_pr` tinyint(1) NOT NULL DEFAULT 0,
  `remarks` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_student_detail` (`student_id`,`setup_detail_id`),
  KEY `master_id` (`master_id`),
  KEY `setup_detail_id` (`setup_detail_id`),
  CONSTRAINT `mark_entries_ibfk_1` FOREIGN KEY (`master_id`) REFERENCES `mark_setup_masters` (`id`) ON DELETE CASCADE,
  CONSTRAINT `mark_entries_ibfk_2` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `mark_entries_ibfk_3` FOREIGN KEY (`setup_detail_id`) REFERENCES `mark_setup_details` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: mark_setup_details
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `mark_setup_details` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `master_id` int(11) NOT NULL,
  `subject_name` varchar(200) NOT NULL,
  `credit_th` decimal(5,2) DEFAULT 0.00,
  `credit_pr` decimal(5,2) DEFAULT 0.00,
  `full_th` decimal(8,2) DEFAULT 0.00,
  `full_pr` decimal(8,2) DEFAULT 0.00,
  `pass_th` decimal(8,2) DEFAULT 0.00,
  `pass_pr` decimal(8,2) DEFAULT 0.00,
  `is_included` tinyint(1) DEFAULT 1,
  `obtain_th` varchar(20) DEFAULT 'INPUT',
  `obtain_pr` varchar(20) DEFAULT 'INPUT',
  `subject_type` varchar(20) DEFAULT 'MAJOR',
  `has_th` tinyint(1) DEFAULT 1,
  `has_pr` tinyint(1) DEFAULT 1,
  PRIMARY KEY (`id`),
  KEY `master_id` (`master_id`),
  CONSTRAINT `mark_setup_details_ibfk_1` FOREIGN KEY (`master_id`) REFERENCES `mark_setup_masters` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: mark_setup_masters
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `mark_setup_masters` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `exam_type_id` int(11) NOT NULL,
  `auto_sum` tinyint(1) DEFAULT 0,
  `total_full_marks` decimal(8,2) DEFAULT 0.00,
  `total_pass_marks` decimal(8,2) DEFAULT 0.00,
  `show_decimals` tinyint(1) DEFAULT 1,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: mark_setup_transfers
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `mark_setup_transfers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `from_exam_id` int(11) NOT NULL,
  `to_exam_id` int(11) NOT NULL,
  `transfer_date` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: parent_exam_group_items
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `parent_exam_group_items` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `parent_group_id` int(11) NOT NULL,
  `exam_group_id` int(11) DEFAULT NULL,
  `per_percent` decimal(5,2) DEFAULT 0.00,
  `display_name` varchar(150) DEFAULT NULL,
  `calc_attendance` tinyint(1) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `parent_group_id` (`parent_group_id`),
  CONSTRAINT `parent_exam_group_items_ibfk_1` FOREIGN KEY (`parent_group_id`) REFERENCES `parent_exam_groups` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: parent_exam_groups
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `parent_exam_groups` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `display_name` varchar(150) DEFAULT NULL,
  `result_date` varchar(50) DEFAULT NULL,
  `result_time` varchar(20) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `display_year_bs` varchar(10) DEFAULT NULL,
  `display_year_ad` varchar(10) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: re_exam_room_allocations
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `re_exam_room_allocations` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `room_id` int(11) NOT NULL,
  `allocations` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`allocations`)),
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_re_room_allocation` (`room_id`),
  CONSTRAINT `re_exam_room_allocations_ibfk_1` FOREIGN KEY (`room_id`) REFERENCES `re_exam_rooms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: re_exam_rooms
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `re_exam_rooms` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) NOT NULL,
  `re_exam_id` int(11) NOT NULL,
  `shift_id` int(11) NOT NULL,
  `room_no` varchar(100) NOT NULL,
  `class_section_id` varchar(50) DEFAULT NULL,
  `layout_type` varchar(50) NOT NULL DEFAULT 'Left / Right',
  `rows_left` int(11) DEFAULT 0,
  `rows_right` int(11) DEFAULT 0,
  `rows_single` int(11) DEFAULT 0,
  `students_per_bench` int(11) DEFAULT 0,
  `capacity_blank` int(11) DEFAULT 0,
  `blank_classes` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`blank_classes`)),
  `capacity` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `orientation_left` varchar(20) DEFAULT 'horizontal',
  `orientation_right` varchar(20) DEFAULT 'horizontal',
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_re_room_shift` (`exam_id`,`re_exam_id`,`shift_id`,`room_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: re_exam_shift_plans
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `re_exam_shift_plans` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_id` int(11) DEFAULT NULL,
  `re_exam_id` int(11) DEFAULT NULL,
  `shift_id` int(11) DEFAULT NULL,
  `class_ids` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`class_ids`)),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: re_exam_types
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `re_exam_types` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `display_name` varchar(150) DEFAULT NULL,
  `order_no` int(11) DEFAULT 0,
  `for_exam_id` int(11) DEFAULT NULL,
  `result_date` varchar(50) DEFAULT NULL,
  `result_time` varchar(20) DEFAULT NULL,
  `classwise_result` tinyint(1) DEFAULT 0,
  `is_active` tinyint(1) DEFAULT 1,
  `teacher_deadline_date` varchar(50) DEFAULT NULL,
  `teacher_deadline_time` varchar(20) DEFAULT NULL,
  `admin_deadline_date` varchar(50) DEFAULT NULL,
  `admin_deadline_time` varchar(20) DEFAULT NULL,
  `for_online_exam` tinyint(1) DEFAULT 0,
  `display_year_bs` varchar(10) DEFAULT NULL,
  `display_year_ad` varchar(10) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: seat_view_publish
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `seat_view_publish` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `exam_type_id` int(11) NOT NULL,
  `shift_id` int(11) NOT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT 0,
  `published_at` datetime DEFAULT NULL,
  `published_by` varchar(100) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_exam_shift` (`exam_type_id`,`shift_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
