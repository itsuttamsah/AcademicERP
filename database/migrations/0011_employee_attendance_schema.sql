-- =====================================================================
-- Academic ERP — Employee Attendance Schema
-- =====================================================================
-- Backs the Attendance ▸ Employee Attendance ▸ Manual Attendance tab.
-- Mirrors the shape of `student_attendance` (0004_attendance_schema.sql)
-- but keyed on teacher_id instead of student_id, plus the extra fields
-- the employee attendance UI needs (department/shift snapshot at the
-- time of marking, and a check-in time).
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS.
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Table: employee_attendance
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `employee_attendance` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `teacher_id` int(11) NOT NULL,
  `department` varchar(100) DEFAULT NULL,
  `shift_id` int(11) DEFAULT NULL,
  `attendance_date` varchar(50) NOT NULL,
  `status` enum('P','A','L') NOT NULL DEFAULT 'P',
  `time_in` varchar(20) DEFAULT '',
  `remarks` varchar(500) DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `unique_teacher_date` (`teacher_id`,`attendance_date`),
  KEY `fk_ea_shift` (`shift_id`),
  CONSTRAINT `fk_ea_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ea_shift` FOREIGN KEY (`shift_id`) REFERENCES `class_shifts` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

SET FOREIGN_KEY_CHECKS = 1;
