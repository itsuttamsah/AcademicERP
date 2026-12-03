-- =====================================================================
-- Academic ERP — Notification Targeting Schema
-- =====================================================================
-- Adds `target_teacher_id` to `notifications` so a notification can be
-- scoped to one specific teacher-portal user (in addition to Admin, who
-- always sees everything), instead of every notification being global.
--
-- NULL target_teacher_id  -> Admin-only (mail, helpdesk, feedback, bill
--                            reminders, messages to students/classes...)
-- target_teacher_id = N   -> visible to Admin AND teacher-portal user N
--                            (e.g. a message addressed to that teacher,
--                            or to a coordinator/accountant, who are
--                            also rows in `teachers`)
--
-- Safe to re-run: guarded by an INFORMATION_SCHEMA column check, same
-- pattern as 0022_notifications_link_schema.sql.
-- =====================================================================

SET @col_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'notifications'
    AND COLUMN_NAME  = 'target_teacher_id'
);

SET @sql = IF(@col_exists = 0,
  'ALTER TABLE `notifications` ADD COLUMN `target_teacher_id` INT DEFAULT NULL AFTER `link`',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @idx_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'notifications'
    AND INDEX_NAME    = 'idx_notifications_target_teacher'
);

SET @sql2 = IF(@idx_exists = 0,
  'CREATE INDEX idx_notifications_target_teacher ON notifications (target_teacher_id)',
  'SELECT 1'
);
PREPARE stmt2 FROM @sql2;
EXECUTE stmt2;
DEALLOCATE PREPARE stmt2;
