-- 0027_app_config_platform_schema.sql
-- Store platform access separately while preserving the existing web flag.

ALTER TABLE app_config
  ADD COLUMN IF NOT EXISTS web_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER is_enabled;

ALTER TABLE app_config
  ADD COLUMN IF NOT EXISTS mobile_enabled TINYINT(1) NOT NULL DEFAULT 1 AFTER web_enabled;

UPDATE app_config
SET web_enabled = is_enabled
WHERE is_enabled = 0 AND web_enabled = 1;

UPDATE app_config
SET mobile_enabled = is_enabled
WHERE is_enabled = 0 AND mobile_enabled = 1;

-- Exam seat planning requires the desktop layout and is intentionally web-only.
UPDATE app_config
SET mobile_enabled = 0
WHERE feature_key = 'exam_seat_plan';
