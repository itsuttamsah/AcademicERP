-- =====================================================================
-- Migration 0039: Enhanced Login History
-- Adds device parsing, failure reason, lockout support, and session IDs
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- Add new columns to login_history (safe: IF NOT EXISTS via column check)
ALTER TABLE `login_history`
  ADD COLUMN IF NOT EXISTS `device_type`    varchar(20)   DEFAULT NULL COMMENT 'desktop|mobile|tablet',
  ADD COLUMN IF NOT EXISTS `browser`        varchar(80)   DEFAULT NULL COMMENT 'Parsed browser name+version',
  ADD COLUMN IF NOT EXISTS `os`             varchar(80)   DEFAULT NULL COMMENT 'Parsed OS name',
  ADD COLUMN IF NOT EXISTS `failure_reason` varchar(150)  DEFAULT NULL COMMENT 'Reason for failed login',
  ADD COLUMN IF NOT EXISTS `session_id`     varchar(64)   DEFAULT NULL COMMENT 'Unique session identifier';

-- Add composite index for faster per-user queries
ALTER TABLE `login_history`
  ADD INDEX IF NOT EXISTS `idx_lh_user_status`  (`username`, `status`),
  ADD INDEX IF NOT EXISTS `idx_lh_user_ts`      (`username`, `timestamp`),
  ADD INDEX IF NOT EXISTS `idx_lh_session`      (`session_id`);

-- Account lockout tracking table
CREATE TABLE IF NOT EXISTS `login_lockouts` (
  `id`           int(11) NOT NULL AUTO_INCREMENT,
  `username`     varchar(100) NOT NULL,
  `locked_until` datetime    NOT NULL,
  `failed_count` int(11) DEFAULT 0,
  `created_at`   datetime DEFAULT current_timestamp(),
  `updated_at`   datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_username` (`username`),
  KEY `idx_locked_until` (`locked_until`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Active sessions table (enables force-logout)
CREATE TABLE IF NOT EXISTS `active_sessions` (
  `id`          int(11) NOT NULL AUTO_INCREMENT,
  `session_id`  varchar(64) NOT NULL,
  `username`    varchar(100) NOT NULL,
  `user_id`     int(11) NOT NULL,
  `ip_address`  varchar(50) DEFAULT NULL,
  `user_agent`  text DEFAULT NULL,
  `device_type` varchar(20) DEFAULT NULL,
  `browser`     varchar(80) DEFAULT NULL,
  `os`          varchar(80) DEFAULT NULL,
  `created_at`  datetime DEFAULT current_timestamp(),
  `expires_at`  datetime DEFAULT NULL,
  `is_revoked`  tinyint(1) DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_session` (`session_id`),
  KEY `idx_as_username` (`username`),
  KEY `idx_as_revoked` (`is_revoked`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

SET FOREIGN_KEY_CHECKS = 1;
