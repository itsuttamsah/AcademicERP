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

-- Domain: teacher_portal


-- ---------------------------------------------------------------------
-- Table: teachers
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `teachers` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `employee_id` varchar(100) DEFAULT NULL,
  `employee_code` varchar(100) NOT NULL,
  `enroll_no` varchar(100) DEFAULT '0',
  `first_name` varchar(100) NOT NULL,
  `middle_name` varchar(100) DEFAULT NULL,
  `last_name` varchar(100) NOT NULL,
  `first_name_np` varchar(100) DEFAULT NULL,
  `middle_name_np` varchar(100) DEFAULT NULL,
  `last_name_np` varchar(100) DEFAULT NULL,
  `gender` varchar(20) DEFAULT 'Male',
  `dob_bs` varchar(50) DEFAULT NULL,
  `dob_ad` varchar(50) DEFAULT NULL,
  `blood_group` varchar(20) DEFAULT NULL,
  `religion` varchar(100) DEFAULT NULL,
  `janajati` tinyint(1) DEFAULT 0,
  `caste` varchar(100) DEFAULT NULL,
  `nationality` varchar(100) DEFAULT NULL,
  `contact_no` varchar(50) DEFAULT NULL,
  `office_phone` varchar(50) DEFAULT NULL,
  `personal_email` varchar(255) DEFAULT NULL,
  `office_email` varchar(255) DEFAULT NULL,
  `marital_status` varchar(50) DEFAULT 'Single',
  `spouse_name` varchar(255) DEFAULT NULL,
  `spouse_phone` varchar(50) DEFAULT NULL,
  `anniversary` varchar(50) DEFAULT NULL,
  `father_name` varchar(255) DEFAULT NULL,
  `father_phone` varchar(50) DEFAULT NULL,
  `mother_name` varchar(255) DEFAULT NULL,
  `mother_phone` varchar(50) DEFAULT NULL,
  `grand_father_name` varchar(255) DEFAULT NULL,
  `qualification` text DEFAULT NULL,
  `pan_id` varchar(100) DEFAULT NULL,
  `citizenship_no` varchar(100) DEFAULT NULL,
  `citizenship_issue_date` varchar(50) DEFAULT NULL,
  `citizenship_issue_place` varchar(100) DEFAULT NULL,
  `license_no` varchar(100) DEFAULT NULL,
  `license_issue_date` varchar(50) DEFAULT NULL,
  `license_expiry_date` varchar(50) DEFAULT NULL,
  `license_issue_place` varchar(100) DEFAULT NULL,
  `passport_no` varchar(100) DEFAULT NULL,
  `passport_issue_date` varchar(50) DEFAULT NULL,
  `passport_expiry_date` varchar(50) DEFAULT NULL,
  `passport_issue_place` varchar(100) DEFAULT NULL,
  `rfid_card_no` varchar(100) DEFAULT '0',
  `national_id_no` varchar(100) DEFAULT NULL,
  `department` varchar(100) DEFAULT NULL,
  `designation` varchar(100) DEFAULT NULL,
  `category` varchar(100) DEFAULT NULL,
  `level` varchar(100) DEFAULT NULL,
  `is_teaching` varchar(20) DEFAULT 'Yes',
  `subject_teacher` varchar(255) DEFAULT NULL,
  `service_type` varchar(100) DEFAULT NULL,
  `join_date` varchar(50) DEFAULT NULL,
  `confirm_date` varchar(50) DEFAULT NULL,
  `retirement_date` varchar(50) DEFAULT NULL,
  `remote_area` varchar(100) DEFAULT NULL,
  `ems_id` varchar(100) DEFAULT NULL,
  `is_physical_disability` tinyint(1) DEFAULT 0,
  `system_user` varchar(100) DEFAULT NULL,
  `tax_role` varchar(100) DEFAULT NULL,
  `perm_country` varchar(100) DEFAULT 'Nepal',
  `perm_province` varchar(100) DEFAULT NULL,
  `perm_district` varchar(100) DEFAULT NULL,
  `perm_municipality` varchar(100) DEFAULT NULL,
  `perm_city` varchar(100) DEFAULT NULL,
  `perm_ward` varchar(50) DEFAULT NULL,
  `perm_street` varchar(255) DEFAULT NULL,
  `perm_house_no` varchar(100) DEFAULT NULL,
  `perm_address` varchar(255) DEFAULT NULL,
  `temp_country` varchar(100) DEFAULT NULL,
  `temp_province` varchar(100) DEFAULT NULL,
  `temp_district` varchar(100) DEFAULT NULL,
  `temp_municipality` varchar(100) DEFAULT NULL,
  `temp_city` varchar(100) DEFAULT NULL,
  `temp_ward` varchar(50) DEFAULT NULL,
  `temp_street` varchar(255) DEFAULT NULL,
  `temp_house_no` varchar(100) DEFAULT NULL,
  `temp_address` varchar(255) DEFAULT NULL,
  `emerg_name` varchar(255) DEFAULT NULL,
  `emerg_rel` varchar(100) DEFAULT NULL,
  `emerg_addr` varchar(255) DEFAULT NULL,
  `emerg_phone` varchar(50) DEFAULT NULL,
  `emerg_mobile` varchar(50) DEFAULT NULL,
  `ssf_accession_no` varchar(100) DEFAULT '0',
  `ssf_no` varchar(100) DEFAULT NULL,
  `cit_code` varchar(100) DEFAULT NULL,
  `cit_acc_no` varchar(100) DEFAULT NULL,
  `cit_amount` varchar(100) DEFAULT NULL,
  `cit_nominee` varchar(255) DEFAULT NULL,
  `cit_nominee_rel` varchar(100) DEFAULT NULL,
  `cit_id_type` varchar(100) DEFAULT NULL,
  `cit_id_no` varchar(100) DEFAULT NULL,
  `cit_id_issue_date` varchar(50) DEFAULT NULL,
  `bank_name` varchar(255) DEFAULT NULL,
  `bank_branch` varchar(255) DEFAULT NULL,
  `bank_acc_no` varchar(100) DEFAULT NULL,
  `bank_acc_name` varchar(255) DEFAULT NULL,
  `photo` varchar(255) DEFAULT NULL,
  `signature` varchar(255) DEFAULT NULL,
  `pan_photo` varchar(255) DEFAULT NULL,
  `citizenship_photo` varchar(255) DEFAULT NULL,
  `national_id_photo` varchar(255) DEFAULT NULL,
  `license_photo` varchar(255) DEFAULT NULL,
  `status` varchar(50) DEFAULT 'active',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `employee_code` (`employee_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


-- ---------------------------------------------------------------------
-- Table: student_remarks
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `student_remarks` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `student_id` int(11) NOT NULL,
  `teacher_id` int(11) NOT NULL,
  `subject_id` int(11) DEFAULT NULL,
  `category` varchar(50) DEFAULT 'general',
  `remark` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_student` (`student_id`),
  KEY `idx_teacher` (`teacher_id`),
  KEY `idx_subject` (`subject_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;


SET FOREIGN_KEY_CHECKS = 1;
