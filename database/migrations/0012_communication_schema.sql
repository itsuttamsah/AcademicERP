-- =====================================================================
-- Academic ERP — Communication Module: Setup Schema (Phase 1)
-- =====================================================================
-- Backs Communication ▸ Setup. Single-row config table (same pattern as
-- `security_settings` in 0009_system_schema.sql) holding Email (SMTP)
-- and SMS gateway configuration.
--
-- Secrets (smtp_password, sms_api_key, sms_api_secret) are stored
-- ENCRYPTED (AES-256-GCM, see backend/utils/commCrypto.js) — never
-- stored or returned to the frontend in plaintext.
--
-- SMS gateway is intentionally generic: sms_api_url + sms_http_method +
-- sms_payload_template let the admin configure ANY provider (Sparrow
-- SMS, Aakash SMS, Twilio-style, etc.) entirely through the Setup UI,
-- with no code changes needed to switch providers.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS.
-- =====================================================================

CREATE TABLE IF NOT EXISTS `comm_settings` (
  `id` int(11) NOT NULL AUTO_INCREMENT,

  -- Email (SMTP)
  `email_enabled` tinyint(1) DEFAULT 0,
  `email_provider` varchar(50) DEFAULT 'custom',
  `smtp_host` varchar(255) DEFAULT NULL,
  `smtp_port` int(11) DEFAULT 587,
  `smtp_secure` tinyint(1) DEFAULT 0,
  `smtp_username` varchar(255) DEFAULT NULL,
  `smtp_password_enc` text DEFAULT NULL,
  `from_email` varchar(255) DEFAULT NULL,
  `from_name` varchar(255) DEFAULT NULL,

  -- SMS Gateway (generic — works with any HTTP-based provider)
  `sms_enabled` tinyint(1) DEFAULT 0,
  `sms_provider` varchar(50) DEFAULT 'custom',
  `sms_api_url` varchar(500) DEFAULT NULL,
  `sms_http_method` enum('GET','POST') DEFAULT 'POST',
  `sms_payload_template` text DEFAULT NULL,
  `sms_api_key_enc` text DEFAULT NULL,
  `sms_api_secret_enc` text DEFAULT NULL,
  `sms_sender_id` varchar(100) DEFAULT NULL,

  `updated_by` int(11) DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Seed the single settings row (id=1) if it doesn't exist yet, so the
-- backend can always assume exactly one row is present.
INSERT INTO `comm_settings` (`id`)
SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM `comm_settings` WHERE `id` = 1);
