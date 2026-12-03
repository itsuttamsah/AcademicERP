-- =====================================================================
-- Academic ERP — Feedback & Help Desk Schema
-- =====================================================================
-- Backs the previously-static FeedbackPage.jsx and HelpDeskPage.jsx with
-- real tables. Both flows create a row in `notifications` (with a `link`
-- back to the relevant page) on submission, so the navbar bell picks
-- them up in real time the same way mail/messages already do.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Table: feedback
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `feedback` (
  `id`               INT AUTO_INCREMENT PRIMARY KEY,
  `category`         VARCHAR(100) NOT NULL,
  `title`            VARCHAR(255) NOT NULL,
  `message`          TEXT DEFAULT NULL,
  `rating`           TINYINT DEFAULT NULL, -- 1-5, nullable for non-rated suggestions
  `submitter_name`   VARCHAR(150) DEFAULT 'Anonymous',
  `submitter_role`   VARCHAR(50) DEFAULT NULL,
  `status`           ENUM('New','In Progress','Reviewed','Resolved') NOT NULL DEFAULT 'New',
  `admin_response`   TEXT DEFAULT NULL,
  `created_at`       DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Table: helpdesk_tickets
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `helpdesk_tickets` (
  `id`               INT AUTO_INCREMENT PRIMARY KEY,
  `ticket_no`        VARCHAR(20) NOT NULL UNIQUE, -- e.g. TKT-1042
  `category`         VARCHAR(100) NOT NULL,
  `title`            VARCHAR(255) NOT NULL,
  `description`      TEXT DEFAULT NULL,
  `priority`         ENUM('Low','Medium','High') NOT NULL DEFAULT 'Medium',
  `status`           ENUM('Open','In Progress','Resolved') NOT NULL DEFAULT 'Open',
  `requester_name`   VARCHAR(150) DEFAULT 'Anonymous',
  `requester_role`   VARCHAR(50) DEFAULT NULL,
  `assigned_to`      VARCHAR(150) DEFAULT NULL,
  `created_at`       DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`       DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
