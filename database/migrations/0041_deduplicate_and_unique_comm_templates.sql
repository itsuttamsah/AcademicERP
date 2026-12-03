-- =====================================================================
-- Academic ERP — Communication Module: Deduplicate & Unique Index (0041)
-- =====================================================================
-- 1. Remove duplicate templates (keeps the row with the lowest ID)
-- 2. Add UNIQUE constraint on (name, type) to prevent duplicates permanently
-- =====================================================================

-- Step 1: Delete duplicate templates keeping the lowest id
DELETE t1 FROM `comm_templates` t1
INNER JOIN `comm_templates` t2
WHERE t1.id > t2.id
  AND LOWER(TRIM(t1.name)) = LOWER(TRIM(t2.name))
  AND t1.type = t2.type;

-- Step 2: Add unique index if not already present
SET @exist := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE table_schema = DATABASE()
    AND table_name = 'comm_templates'
    AND index_name = 'uq_comm_templates_name_type'
);

SET @sqlstmt := IF(@exist = 0,
  'ALTER TABLE `comm_templates` ADD UNIQUE KEY `uq_comm_templates_name_type` (`name`, `type`)',
  'SELECT "Index already exists"'
);

PREPARE stmt FROM @sqlstmt;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
