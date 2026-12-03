-- Add left employee tracking columns to teachers table
ALTER TABLE teachers
  ADD COLUMN IF NOT EXISTS left_date VARCHAR(50) DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS left_remarks TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS left_document VARCHAR(255) DEFAULT NULL;
