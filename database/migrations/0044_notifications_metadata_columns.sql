-- Add title, category, and priority columns to notifications table
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS title VARCHAR(255) DEFAULT NULL AFTER id,
  ADD COLUMN IF NOT EXISTS category VARCHAR(60) DEFAULT 'General' AFTER type,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(30) DEFAULT 'Normal' AFTER category;
