-- ──────────────────────────────────────────────────────────
-- 1. WEBSITE SETTINGS (Key-Value store for all site config)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_settings` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `setting_key`   VARCHAR(100) NOT NULL,
  `setting_value` TEXT,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_setting_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 2. WEBSITE CATEGORIES (Notice / News categories)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_categories` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`        VARCHAR(100) NOT NULL,
  `description` TEXT,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 3. WEBSITE NOTICES (Board notices, popup banners, mobile)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_notices` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `heading`             VARCHAR(255) NOT NULL,
  `description`         TEXT,
  `content`             LONGTEXT,
  `event_date`          VARCHAR(20) DEFAULT NULL,
  `category`            VARCHAR(100) NOT NULL DEFAULT 'General',
  `image_url`           VARCHAR(500) DEFAULT NULL,
  `order_no`            INT NOT NULL DEFAULT 0,
  `show_on_website`     TINYINT(1) NOT NULL DEFAULT 1,
  `show_on_app`         TINYINT(1) NOT NULL DEFAULT 1,
  `show_as_popup_banner` TINYINT(1) NOT NULL DEFAULT 0,
  `valid_from`          DATE DEFAULT NULL,
  `valid_until`         DATE DEFAULT NULL,
  `is_active`           TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_active_order` (`is_active`, `order_no`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 4. WEBSITE NEWS (News & Blog posts)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_news` (
  `id`              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `heading`         VARCHAR(255) NOT NULL,
  `description`     TEXT,
  `content`         LONGTEXT,
  `event_date`      VARCHAR(20) DEFAULT NULL,
  `category`        VARCHAR(100) NOT NULL DEFAULT 'General',
  `author_name`     VARCHAR(150) NOT NULL DEFAULT 'Admin',
  `image_url`       VARCHAR(500) DEFAULT NULL,
  `order_no`        INT NOT NULL DEFAULT 0,
  `show_on_website` TINYINT(1) NOT NULL DEFAULT 1,
  `show_on_app`     TINYINT(1) NOT NULL DEFAULT 1,
  `is_active`       TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at`      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_active` (`is_active`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 5. WEBSITE QUOTES & WISHES (Daily quotes, greetings)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_quotes_wishes` (
  `id`                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `quote_text`         TEXT NOT NULL,
  `author_name`        VARCHAR(150) NOT NULL,
  `author_designation` VARCHAR(150) DEFAULT NULL,
  `image_url`          VARCHAR(500) DEFAULT NULL,
  `category`           VARCHAR(100) NOT NULL DEFAULT 'Quote',
  `order_no`           INT NOT NULL DEFAULT 0,
  `show_on_website`    TINYINT(1) NOT NULL DEFAULT 1,
  `show_on_app`        TINYINT(1) NOT NULL DEFAULT 1,
  `is_active`          TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 6. WEBSITE TESTIMONIALS (Parent / student reviews)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_testimonials` (
  `id`                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `client_name`         VARCHAR(150) NOT NULL,
  `client_designation`  VARCHAR(150) DEFAULT NULL,
  `message`             TEXT NOT NULL,
  `rating`              TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `image_url`           VARCHAR(500) DEFAULT NULL,
  `order_no`            INT NOT NULL DEFAULT 0,
  `is_active`           TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`          TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 7. WEBSITE FEEDBACK (Contact form submissions / inbox)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_feedback` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`       VARCHAR(150) NOT NULL,
  `email`      VARCHAR(200) DEFAULT NULL,
  `phone`      VARCHAR(30) DEFAULT NULL,
  `subject`    VARCHAR(255) DEFAULT NULL,
  `message`    TEXT NOT NULL,
  `source`     VARCHAR(50) DEFAULT 'website',
  `is_read`    TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 8. WEBSITE SLIDERS (Home page image sliders)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_sliders` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`       VARCHAR(255) DEFAULT NULL,
  `subtitle`    VARCHAR(255) DEFAULT NULL,
  `image_url`   VARCHAR(500) NOT NULL,
  `button_text` VARCHAR(100) DEFAULT NULL,
  `button_link` VARCHAR(500) DEFAULT NULL,
  `sort_order`  INT NOT NULL DEFAULT 0,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 9. WEBSITE BANNERS (Popup / announcement banners)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_banners` (
  `id`                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`                 VARCHAR(255) DEFAULT NULL,
  `description`           TEXT DEFAULT NULL,
  `image_url`             VARCHAR(500) NOT NULL,
  `link_url`              VARCHAR(500) DEFAULT NULL,
  `button_text`           VARCHAR(100) NOT NULL DEFAULT 'Learn More',
  `start_date`            DATE DEFAULT NULL,
  `end_date`              DATE DEFAULT NULL,
  `sort_order`            INT NOT NULL DEFAULT 0,
  `is_active`             TINYINT(1) NOT NULL DEFAULT 1,
  `display_each_time`     TINYINT(1) NOT NULL DEFAULT 1,
  `for_online_registration` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at`            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 10. WEBSITE ALBUMS (Photo gallery albums)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_albums` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`       VARCHAR(255) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `cover_image` VARCHAR(500) DEFAULT NULL,
  `sort_order`  INT NOT NULL DEFAULT 0,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 11. WEBSITE GALLERY (Individual photos inside albums)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_gallery` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `album_id`   INT UNSIGNED NOT NULL,
  `title`      VARCHAR(255) DEFAULT NULL,
  `image_url`  VARCHAR(500) NOT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active`  TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_album` (`album_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 12. WEBSITE VIDEOS (YouTube / video gallery)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_videos` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`         VARCHAR(255) NOT NULL,
  `video_url`     VARCHAR(500) NOT NULL,
  `thumbnail_url` VARCHAR(500) DEFAULT NULL,
  `sort_order`    INT NOT NULL DEFAULT 0,
  `is_active`     TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 13. WEBSITE VISIONS (Vision & Mission statements)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_visions` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `heading`    VARCHAR(255) NOT NULL,
  `content`    TEXT,
  `image_url`  VARCHAR(500) DEFAULT NULL,
  `order_no`   INT NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 14. WEBSITE MESSAGES (Principal / Chairman messages)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_messages` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `heading`       VARCHAR(255) DEFAULT NULL,
  `name`          VARCHAR(150) NOT NULL,
  `designation`   VARCHAR(150) DEFAULT NULL,
  `qualification` VARCHAR(255) DEFAULT NULL,
  `content`       LONGTEXT,
  `image_url`     VARCHAR(500) DEFAULT NULL,
  `order_no`      INT NOT NULL DEFAULT 0,
  `facebook`      VARCHAR(300) DEFAULT NULL,
  `twitter`       VARCHAR(300) DEFAULT NULL,
  `instagram`     VARCHAR(300) DEFAULT NULL,
  `linkedin`      VARCHAR(300) DEFAULT NULL,
  `youtube`       VARCHAR(300) DEFAULT NULL,
  `gmail`         VARCHAR(200) DEFAULT NULL,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 15. WEBSITE TEAM MEMBERS (Faculty / Staff list)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_team_members` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(150) NOT NULL,
  `designation`   VARCHAR(150) DEFAULT NULL,
  `department`    VARCHAR(150) DEFAULT NULL,
  `qualification` VARCHAR(255) DEFAULT NULL,
  `image_url`     VARCHAR(500) DEFAULT NULL,
  `order_no`      INT NOT NULL DEFAULT 0,
  `facebook`      VARCHAR(300) DEFAULT NULL,
  `twitter`       VARCHAR(300) DEFAULT NULL,
  `instagram`     VARCHAR(300) DEFAULT NULL,
  `linkedin`      VARCHAR(300) DEFAULT NULL,
  `youtube`       VARCHAR(300) DEFAULT NULL,
  `gmail`         VARCHAR(200) DEFAULT NULL,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 16. WEBSITE COMMITTEE MEMBERS (SMC / Board members)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_committee_members` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(150) NOT NULL,
  `designation`   VARCHAR(150) DEFAULT NULL,
  `department`    VARCHAR(150) DEFAULT NULL,
  `qualification` VARCHAR(255) DEFAULT NULL,
  `image_url`     VARCHAR(500) DEFAULT NULL,
  `order_no`      INT NOT NULL DEFAULT 0,
  `facebook`      VARCHAR(300) DEFAULT NULL,
  `twitter`       VARCHAR(300) DEFAULT NULL,
  `instagram`     VARCHAR(300) DEFAULT NULL,
  `linkedin`      VARCHAR(300) DEFAULT NULL,
  `youtube`       VARCHAR(300) DEFAULT NULL,
  `gmail`         VARCHAR(200) DEFAULT NULL,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 17. WEBSITE GRIEVANCE MEMBERS (Grievance committee)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_grievance_members` (
  `id`            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`          VARCHAR(150) NOT NULL,
  `designation`   VARCHAR(150) DEFAULT NULL,
  `department`    VARCHAR(150) DEFAULT NULL,
  `qualification` VARCHAR(255) DEFAULT NULL,
  `image_url`     VARCHAR(500) DEFAULT NULL,
  `order_no`      INT NOT NULL DEFAULT 0,
  `facebook`      VARCHAR(300) DEFAULT NULL,
  `twitter`       VARCHAR(300) DEFAULT NULL,
  `instagram`     VARCHAR(300) DEFAULT NULL,
  `linkedin`      VARCHAR(300) DEFAULT NULL,
  `youtube`       VARCHAR(300) DEFAULT NULL,
  `gmail`         VARCHAR(200) DEFAULT NULL,
  `created_at`    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 18. WEBSITE ACHIEVEMENTS (Awards, merit list)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_achievements` (
  `id`               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`            VARCHAR(255) NOT NULL,
  `category`         VARCHAR(100) NOT NULL DEFAULT 'Our Achievement',
  `achievement_date` VARCHAR(30) DEFAULT NULL,
  `description`      TEXT DEFAULT NULL,
  `content`          LONGTEXT DEFAULT NULL,
  `image_url`        VARCHAR(500) DEFAULT NULL,
  `sort_order`       INT NOT NULL DEFAULT 0,
  `is_active`        TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_active_sort` (`is_active`, `sort_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 19. WEBSITE ALUMNI (Proud alumni)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_alumni` (
  `id`           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name`         VARCHAR(150) NOT NULL,
  `batch`        VARCHAR(50) DEFAULT NULL,
  `passing_year` VARCHAR(10) DEFAULT NULL,
  `profession`   VARCHAR(200) DEFAULT NULL,
  `achievement`  TEXT DEFAULT NULL,
  `photo_url`    VARCHAR(500) DEFAULT NULL,
  `is_proud`     TINYINT(1) NOT NULL DEFAULT 0,
  `order_no`     INT NOT NULL DEFAULT 0,
  `is_active`    TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 20. WEBSITE DOWNLOADS (PDF notices, disclosures)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_downloads` (
  `id`         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`      VARCHAR(255) NOT NULL,
  `category`   VARCHAR(100) NOT NULL DEFAULT 'Other',
  `file_url`   VARCHAR(500) NOT NULL,
  `file_type`  VARCHAR(20) DEFAULT NULL,
  `sort_order` INT NOT NULL DEFAULT 0,
  `is_active`  TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ──────────────────────────────────────────────────────────
-- 21. WEBSITE ACADEMIC PROGRAMS (Courses offered)
-- ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS `website_academic_programs` (
  `id`          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `title`       VARCHAR(255) NOT NULL,
  `description` TEXT DEFAULT NULL,
  `image_url`   VARCHAR(500) DEFAULT NULL,
  `order_no`    INT NOT NULL DEFAULT 0,
  `is_active`   TINYINT(1) NOT NULL DEFAULT 1,
  `created_at`  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ============================================================
-- END OF WEBSITE MANAGEMENT TABLES (21 tables total)
-- ============================================================
