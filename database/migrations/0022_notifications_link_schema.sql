-- =====================================================================
-- Academic ERP — Notification Link Schema
-- =====================================================================
-- Adds a `link` column to `notifications` so a notification can carry
-- the in-app route it relates to (e.g. /communication/mailbox,
-- /communication/messages). The navbar bell uses this to navigate the
-- user straight to the relevant page when they click a notification.
--
-- Safe to re-run: guarded by an INFORMATION_SCHEMA column check, same
-- pattern as 0014_attendance_notification_schema.sql.
-- =====================================================================

SET @col_exists = (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME   = 'notifications'
    AND COLUMN_NAME  = 'link'
);

SET @sql = IF(@col_exists = 0,
  'ALTER TABLE `notifications` ADD COLUMN `link` VARCHAR(255) DEFAULT NULL AFTER `type`',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
