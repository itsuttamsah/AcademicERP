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

-- Domain: students


-- ---------------------------------------------------------------------
-- Table: students
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `students` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `registration_no` varchar(100) NOT NULL,
  `first_name` varchar(100) DEFAULT NULL,
  `middle_name` varchar(100) DEFAULT NULL,
  `last_name` varchar(100) DEFAULT NULL,
  `first_name_nep` varchar(100) DEFAULT NULL,
  `middle_name_nep` varchar(100) DEFAULT NULL,
  `last_name_nep` varchar(100) DEFAULT NULL,
  `gender` varchar(20) DEFAULT 'Male',
  `contact_no` varchar(50) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `class_id` int(11) DEFAULT NULL,
  `section_id` int(11) DEFAULT NULL,
  `roll_no` varchar(50) DEFAULT NULL,
  `symbol_no` varchar(100) DEFAULT NULL,
  `admit_date` varchar(50) DEFAULT NULL,
  `dob_bs` varchar(50) DEFAULT NULL,
  `dob_ad` varchar(50) DEFAULT NULL,
  `religion` varchar(100) DEFAULT NULL,
  `janajati_status` tinyint(1) DEFAULT 0,
  `caste` varchar(100) DEFAULT NULL,
  `nationality` varchar(100) DEFAULT NULL,
  `blood_group` varchar(20) DEFAULT NULL,
  `mother_tongue` varchar(100) DEFAULT NULL,
  `height` varchar(50) DEFAULT NULL,
  `weight` varchar(50) DEFAULT NULL,
  `aim` varchar(255) DEFAULT NULL,
  `physical_disability` tinyint(1) DEFAULT 0,
  `birth_cert_no` varchar(100) DEFAULT NULL,
  `citizenship_no` varchar(100) DEFAULT NULL,
  `national_id_no` varchar(100) DEFAULT NULL,
  `enquiry_no` varchar(100) DEFAULT NULL,
  `referral_code` varchar(100) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `academic_year` varchar(100) DEFAULT NULL,
  `enrollment_year` varchar(10) DEFAULT NULL,
  `is_new_student` tinyint(1) DEFAULT 1,
  `student_type` varchar(100) DEFAULT NULL,
  `medium` varchar(100) DEFAULT NULL,
  `house_name` varchar(100) DEFAULT NULL,
  `house_dress` varchar(100) DEFAULT NULL,
  `transport_point` varchar(255) DEFAULT NULL,
  `boarders_type` varchar(100) DEFAULT NULL,
  `board_name` varchar(100) DEFAULT NULL,
  `board_reg_no` varchar(100) DEFAULT NULL,
  `enroll_no` varchar(100) DEFAULT '0',
  `rfid_card_no` varchar(100) DEFAULT '0',
  `ems_id` varchar(100) DEFAULT NULL,
  `ledger_pana_no` varchar(100) DEFAULT NULL,
  `first_admission_class` varchar(100) DEFAULT NULL,
  `father_name` varchar(255) DEFAULT NULL,
  `father_profession` varchar(255) DEFAULT NULL,
  `father_contact` varchar(100) DEFAULT NULL,
  `father_email` varchar(255) DEFAULT NULL,
  `father_income` varchar(100) DEFAULT '0',
  `mother_name` varchar(255) DEFAULT NULL,
  `mother_profession` varchar(255) DEFAULT NULL,
  `mother_contact` varchar(100) DEFAULT NULL,
  `mother_email` varchar(255) DEFAULT NULL,
  `mother_income` varchar(100) DEFAULT '0',
  `family_type` varchar(100) DEFAULT 'Nuclear',
  `guardian_type` varchar(50) DEFAULT 'Other',
  `guardian_name` varchar(255) DEFAULT NULL,
  `guardian_relation` varchar(100) DEFAULT NULL,
  `guardian_profession` varchar(255) DEFAULT NULL,
  `guardian_contact` varchar(100) DEFAULT NULL,
  `guardian_email` varchar(255) DEFAULT NULL,
  `guardian_address` varchar(255) DEFAULT NULL,
  `donor_name` varchar(255) DEFAULT NULL,
  `perm_address` varchar(255) DEFAULT NULL,
  `perm_province` varchar(100) DEFAULT NULL,
  `perm_district` varchar(100) DEFAULT NULL,
  `perm_local_level` varchar(100) DEFAULT NULL,
  `perm_ward` varchar(50) DEFAULT '0',
  `perm_street` varchar(255) DEFAULT NULL,
  `perm_house_no` varchar(100) DEFAULT NULL,
  `curr_address` varchar(255) DEFAULT NULL,
  `curr_province` varchar(100) DEFAULT NULL,
  `curr_district` varchar(100) DEFAULT NULL,
  `curr_local_level` varchar(100) DEFAULT NULL,
  `curr_ward` varchar(50) DEFAULT '0',
  `curr_street` varchar(255) DEFAULT NULL,
  `curr_house_no` varchar(100) DEFAULT NULL,
  `curr_country` varchar(100) DEFAULT 'Nepal',
  `passout_class` varchar(100) DEFAULT NULL,
  `passout_symbol_no` varchar(100) DEFAULT NULL,
  `passout_gpa` varchar(50) DEFAULT NULL,
  `passout_grade` varchar(50) DEFAULT NULL,
  `passout_remarks` text DEFAULT NULL,
  `left_date` varchar(50) DEFAULT NULL COMMENT 'Date when student left (YYYY-MM-DD format)',
  `left_reason` text DEFAULT NULL COMMENT 'Reason for student leaving',
  `photo` varchar(255) DEFAULT NULL,
  `signature` varchar(255) DEFAULT NULL,
  `guardian_photo` varchar(255) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `pa_local_level` varchar(100) DEFAULT NULL,
  `pa_province` varchar(100) DEFAULT NULL,
  `pa_district` varchar(100) DEFAULT NULL,
  `pa_village` varchar(100) DEFAULT NULL,
  `passout_year_id` int(11) DEFAULT NULL,
  `passout_class_id` int(11) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `registration_no` (`registration_no`),
  KEY `class_id` (`class_id`),
  KEY `section_id` (`section_id`),
  KEY `passout_year_id` (`passout_year_id`),
  CONSTRAINT `students_ibfk_1` FOREIGN KEY (`class_id`) REFERENCES `classes` (`id`),
  CONSTRAINT `students_ibfk_2` FOREIGN KEY (`section_id`) REFERENCES `sections` (`id`),
  CONSTRAINT `students_ibfk_3` FOREIGN KEY (`passout_year_id`) REFERENCES `academic_years` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_academic_history
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_academic_history` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `class_name` varchar(100) NOT NULL,
  `level` varchar(100) DEFAULT NULL,
  `university` varchar(255) DEFAULT NULL,
  `exam` varchar(100) DEFAULT NULL,
  `passout_year` varchar(50) DEFAULT NULL,
  `symbol_no` varchar(100) DEFAULT NULL,
  `marks_obtained` varchar(50) DEFAULT '0',
  `percentage` varchar(50) DEFAULT '0',
  `division` varchar(50) DEFAULT NULL,
  `gpa` varchar(50) DEFAULT '0',
  `school_college` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `student_id` (`student_id`),
  CONSTRAINT `student_academic_history_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_exemptions
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_exemptions` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `exemption_category_id` int(11) NOT NULL,
  `academic_year_id` int(11) NOT NULL,
  `remarks` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `idx_student_category_year` (`student_id`,`exemption_category_id`,`academic_year_id`),
  KEY `exemption_category_id` (`exemption_category_id`),
  KEY `academic_year_id` (`academic_year_id`),
  CONSTRAINT `student_exemptions_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_exemptions_ibfk_2` FOREIGN KEY (`exemption_category_id`) REFERENCES `fee_exemption_categories` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_exemptions_ibfk_3` FOREIGN KEY (`academic_year_id`) REFERENCES `academic_years` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_siblings
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_siblings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `sibling_student_id` int(11) DEFAULT NULL,
  `class_sec` varchar(100) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `relation` varchar(100) DEFAULT NULL,
  `remarks` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `student_id` (`student_id`),
  KEY `idx_sibling_student_id` (`sibling_student_id`),
  CONSTRAINT `student_siblings_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `students` (`id`) ON DELETE CASCADE,
  CONSTRAINT `student_siblings_ibfk_2` FOREIGN KEY (`sibling_student_id`) REFERENCES `students` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_year_history
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_year_history` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `academic_year` varchar(100) NOT NULL,
  `class_id` int(11) DEFAULT NULL,
  `class_name` varchar(100) DEFAULT NULL,
  `section_id` int(11) DEFAULT NULL,
  `roll_no` varchar(50) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_student_year` (`student_id`,`academic_year`),
  KEY `idx_academic_year` (`academic_year`),
  KEY `idx_student_id` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
