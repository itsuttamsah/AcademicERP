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

-- Domain: attendance


-- ---------------------------------------------------------------------
-- Table: bulk_class_attendance
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `bulk_class_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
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
  UNIQUE KEY `unique_bulk` (`class_id`,`section_id`,`attendance_date`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_attendance
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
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
  UNIQUE KEY `unique_student_date` (`student_id`,`attendance_date`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_monthly_attendance
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_monthly_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `class_id` int(11) NOT NULL,
  `section_id` int(11) DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `month_no` tinyint(4) NOT NULL,
  `present_days` int(11) DEFAULT 0,
  `absent_days` int(11) DEFAULT 0,
  `leave_days` int(11) DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_student_month_year` (`student_id`,`month_no`,`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
