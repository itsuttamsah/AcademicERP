-- =====================================================================
-- Migration 0021: Manual Billing Tables
-- =====================================================================

CREATE TABLE IF NOT EXISTS `manual_bills` (
  `id`                  int(11) NOT NULL AUTO_INCREMENT,
  `bill_no`             varchar(50) NOT NULL,
  `bill_date`           varchar(20) NOT NULL,
  `billing_type`        enum('MEMO','SALESINVOICE','DEBITNOTE','CREDITNOTE') NOT NULL DEFAULT 'MEMO',
  `for_month`           varchar(30) DEFAULT NULL,
  `for_class_id`        int(11) DEFAULT NULL,
  `student_id`          int(11) DEFAULT NULL,
  `is_other`            tinyint(1) NOT NULL DEFAULT 0,
  `other_name`          varchar(255) DEFAULT NULL,
  `other_address`       varchar(255) DEFAULT NULL,
  `other_class_sec`     varchar(100) DEFAULT NULL,
  `source`              varchar(50) DEFAULT 'Others',
  `cash_bank_ledger`    varchar(255) DEFAULT NULL,
  `ref_no`              varchar(100) DEFAULT NULL,
  `remarks`             text DEFAULT NULL,
  `total_amount`        decimal(10,2) NOT NULL DEFAULT 0.00,
  `academic_year`       varchar(20) NOT NULL,
  `is_cancelled`        tinyint(1) NOT NULL DEFAULT 0,
  `created_by`          int(11) DEFAULT NULL,
  `created_at`          timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at`          timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `manual_bill_no_unique` (`bill_no`),
  KEY `idx_mb_student` (`student_id`),
  KEY `idx_mb_class` (`for_class_id`),
  KEY `idx_mb_date` (`bill_date`),
  KEY `idx_mb_year` (`academic_year`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS `manual_bill_items` (
  `id`          int(11) NOT NULL AUTO_INCREMENT,
  `bill_id`     int(11) NOT NULL,
  `fee_item_id` int(11) DEFAULT NULL,
  `fee_name`    varchar(255) NOT NULL,
  `qty`         decimal(10,2) NOT NULL DEFAULT 1.00,
  `rate`        decimal(10,2) NOT NULL DEFAULT 0.00,
  `dis_percent` decimal(10,2) DEFAULT 0.00,
  `dis_amt`     decimal(10,2) DEFAULT 0.00,
  `tax_rate`    decimal(10,2) DEFAULT 0.00,
  `tax_amt`     decimal(10,2) DEFAULT 0.00,
  `receivable`  decimal(10,2) NOT NULL DEFAULT 0.00,
  PRIMARY KEY (`id`),
  KEY `idx_mbi_bill` (`bill_id`),
  CONSTRAINT `mbi_bill_fk` FOREIGN KEY (`bill_id`) REFERENCES `manual_bills` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
