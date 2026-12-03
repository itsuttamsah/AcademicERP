-- =====================================================================
-- Academic ERP — Communication Module: Templates Schema (Phase 1)
-- =====================================================================
-- Backs Communication ▸ Templates. Reusable content for Email/SMS/
-- Notification sends, referenced by name when composing an Announcement
-- or Notification later in Phase 1.
--
-- Body/subject may contain placeholders like {student_name}, {class_name},
-- {parent_name}, {date} — substituted at send time by whatever composes
-- using the template. No fixed placeholder list is enforced here; the
-- compose screen documents which ones are available per context.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `comm_templates` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `type` enum('email','sms','notification') NOT NULL DEFAULT 'notification',
  `subject` varchar(255) DEFAULT NULL,
  `body` text NOT NULL,
  `created_by` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_comm_templates_type` (`type`),
  CONSTRAINT `fk_comm_templates_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
