-- ============================================================
--  The 4 tables missing from website_management_18tables.sql,
--  confirmed against actual usage in routes/websitemanagement/
--  (academic.js, pages.js). Safe to import: IF NOT EXISTS.
-- ============================================================

-- website_facilities — used by academic.js AND pages.js (same table, two route files)
CREATE TABLE IF NOT EXISTS `website_facilities` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `heading`     VARCHAR(255) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `content`     LONGTEXT DEFAULT NULL,
  `image_url`   VARCHAR(500) DEFAULT NULL,
  `order_no`    INT NOT NULL DEFAULT 0,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- website_rules — used by academic.js AND pages.js
CREATE TABLE IF NOT EXISTS `website_rules` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `category`         VARCHAR(150) NOT NULL,
  `rule_title`       VARCHAR(255) NOT NULL,
  `rule_description` TEXT DEFAULT NULL,
  `order_no`         INT NOT NULL DEFAULT 0,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- website_syllabus — used by pages.js
CREATE TABLE IF NOT EXISTS `website_syllabus` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `class_name`   VARCHAR(100) NOT NULL,
  `subject_code` VARCHAR(50) DEFAULT NULL,
  `subject_name` VARCHAR(150) NOT NULL,
  `book_name`    VARCHAR(255) DEFAULT NULL,
  `publisher`    VARCHAR(150) DEFAULT NULL,
  `order_no`     INT NOT NULL DEFAULT 0,
  `created_at`   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- website_pages — THIS IS THE ONE CAUSING TODAY'S ERROR (about-us page).
-- Read carefully: unlike the others, this table is used as a generic
-- key/value config store — the code builds INSERT/UPDATE column lists
-- dynamically from whatever fields the frontend form sends for a given
-- page slug. That means the columns below cover what's visible in the
-- code today (the default fallback fields, plus the upload fields), but
-- if a page's edit form sends a field name not listed here, you'll get
-- a NEW, different "Unknown column" error for that specific field —
-- which is actually easy to fix at that point (just ALTER TABLE ADD
-- COLUMN for that one field), not a sign this table is broken.
CREATE TABLE IF NOT EXISTS `website_pages` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `slug`             VARCHAR(100) NOT NULL,
  `title`            VARCHAR(255) DEFAULT NULL,
  `hero_image`       VARCHAR(500) DEFAULT NULL,
  `content_heading`  VARCHAR(255) DEFAULT NULL,
  `content`          LONGTEXT DEFAULT NULL,
  `side_image`       VARCHAR(500) DEFAULT NULL,
  `side_image_2`     VARCHAR(500) DEFAULT NULL,
  `image_url`        VARCHAR(500) DEFAULT NULL,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;