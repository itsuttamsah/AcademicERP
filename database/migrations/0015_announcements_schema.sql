-- 0015_announcements_schema.sql
-- Communication Module: Announcements Table
-- Run this migration against the `school` database.

CREATE TABLE IF NOT EXISTS comm_announcements (
  id               INT           AUTO_INCREMENT PRIMARY KEY,
  title            VARCHAR(255)  NOT NULL,
  category         VARCHAR(50)   NOT NULL DEFAULT 'General',
  target_audience  VARCHAR(100)  NOT NULL DEFAULT 'Entire Institution',
  publish_date     VARCHAR(50)   NOT NULL,
  expiry_date      VARCHAR(50)   DEFAULT NULL,
  author_name      VARCHAR(150)  NOT NULL DEFAULT '',
  content          TEXT          NOT NULL,
  attachment_url   VARCHAR(500)  DEFAULT NULL,
  is_pinned        TINYINT(1)    NOT NULL DEFAULT 0,
  is_active        TINYINT(1)    NOT NULL DEFAULT 1,
  views_count      INT           NOT NULL DEFAULT 0,
  created_at       TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Sample seed data (remove if not needed in production)
INSERT IGNORE INTO comm_announcements
  (title, category, target_audience, publish_date, expiry_date, author_name, content, is_pinned)
VALUES
  ('Welcome to New Academic Year 2082-83',
   'Academic', 'Entire Institution',
   '2083-04-01', '2083-04-30', 'Principal Office',
   'We warmly welcome all students, parents, and staff to the new academic year 2082-83. Classes begin from Baisakh 3, 2083.',
   1),
  ('First Terminal Exam Routine',
   'Examination', 'Class 8, 9 & 10',
   '2083-04-05', '2083-04-25', 'Examination Controller',
   'The official examination routine for the First Terminal Examination has been published. Please check the notice board.',
   1),
  ('Annual Sports Day - Registrations Open',
   'Event', 'Entire Institution',
   '2083-04-08', '2083-04-20', 'Sports Committee',
   'Annual Sports Day registrations are now open. Students can register for athletics, football, and indoor games.',
   0);
