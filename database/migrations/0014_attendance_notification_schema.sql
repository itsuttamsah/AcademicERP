-- =====================================================================
-- Academic ERP — Attendance Notification Schema
-- =====================================================================
-- Adds late_notification_time to class_shifts and creates a log table
-- to track sent attendance notifications (prevents duplicate sends).
--
-- Safe to re-run: uses IF NOT EXISTS / IF NOT EXISTS column check.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Add late_notification_time column to class_shifts
-- ---------------------------------------------------------------------
SET @col_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'class_shifts'
    AND COLUMN_NAME  = 'late_notification_time'
);

SET @sql = IF(@col_exists = 0,
  'ALTER TABLE `class_shifts` ADD COLUMN `late_notification_time` TIME DEFAULT NULL AFTER `absent_notification_time`',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- ---------------------------------------------------------------------
-- 2) Notification log — one row per notification sent
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attendance_notification_log` (
  `id`                int(11) NOT NULL AUTO_INCREMENT,
  `teacher_id`        int(11) NOT NULL,
  `attendance_date`   varchar(50) NOT NULL,
  `notification_type` enum('late','absent') NOT NULL,
  `shift_id`          int(11) DEFAULT NULL,
  `channel`           enum('email','sms') NOT NULL,
  `template_id`       int(11) DEFAULT NULL,
  `recipient`         varchar(255) DEFAULT NULL,
  `status`            enum('sent','failed') NOT NULL DEFAULT 'sent',
  `error_message`     varchar(500) DEFAULT NULL,
  `sent_at`           timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_notif_dedup` (`teacher_id`, `attendance_date`, `notification_type`, `channel`),
  KEY `idx_notif_date` (`attendance_date`),
  KEY `idx_notif_type` (`notification_type`),
  CONSTRAINT `fk_notif_teacher` FOREIGN KEY (`teacher_id`) REFERENCES `teachers` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_notif_shift`   FOREIGN KEY (`shift_id`)   REFERENCES `class_shifts` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_notif_tpl`     FOREIGN KEY (`template_id`) REFERENCES `comm_templates` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
