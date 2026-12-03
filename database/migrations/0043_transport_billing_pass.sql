-- ============================================================================
-- Migration 0043: Transport Billing & Bus Pass Management
-- 1. Transport Bills (monthly invoice generation)
-- 2. Bus Pass (card-based student bus pass)
-- ============================================================================

-- 1. Transport Bills Table
CREATE TABLE IF NOT EXISTS transport_bills (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  assignment_id INT DEFAULT NULL,
  academic_year VARCHAR(20) NOT NULL,
  bill_month VARCHAR(20) NOT NULL,
  bill_date VARCHAR(20) NOT NULL,
  route_id INT DEFAULT NULL,
  pickup_stop_id INT DEFAULT NULL,
  service_type ENUM('One-way','Two-way') NOT NULL DEFAULT 'Two-way',
  monthly_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  discount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  fine DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  net_amount DECIMAL(12,2) GENERATED ALWAYS AS (monthly_fee - discount + fine) STORED,
  paid_amount DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  balance DECIMAL(12,2) GENERATED ALWAYS AS (monthly_fee - discount + fine - paid_amount) STORED,
  payment_date VARCHAR(20) DEFAULT NULL,
  payment_mode ENUM('Cash','Online','Cheque','Transfer') DEFAULT NULL,
  receipt_no VARCHAR(50) DEFAULT NULL,
  status ENUM('Unpaid','Paid','Partial','Cancelled') NOT NULL DEFAULT 'Unpaid',
  remarks VARCHAR(500) DEFAULT NULL,
  generated_by VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE SET NULL,
  INDEX idx_tb_student (student_id),
  INDEX idx_tb_academic_year (academic_year),
  INDEX idx_tb_bill_month (bill_month),
  INDEX idx_tb_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Bus Pass Table
CREATE TABLE IF NOT EXISTS transport_bus_passes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  assignment_id INT DEFAULT NULL,
  academic_year VARCHAR(20) NOT NULL,
  pass_no VARCHAR(50) NOT NULL UNIQUE,
  route_id INT DEFAULT NULL,
  pickup_stop_id INT DEFAULT NULL,
  service_type ENUM('One-way','Two-way') NOT NULL DEFAULT 'Two-way',
  issue_date VARCHAR(20) NOT NULL,
  valid_from VARCHAR(20) NOT NULL,
  valid_until VARCHAR(20) NOT NULL,
  pass_type ENUM('Monthly','Quarterly','Annual') NOT NULL DEFAULT 'Monthly',
  photo_url VARCHAR(500) DEFAULT NULL,
  status ENUM('Active','Expired','Cancelled','Lost') NOT NULL DEFAULT 'Active',
  remarks VARCHAR(500) DEFAULT NULL,
  issued_by VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE SET NULL,
  INDEX idx_tbp_student (student_id),
  INDEX idx_tbp_academic_year (academic_year),
  INDEX idx_tbp_pass_no (pass_no),
  INDEX idx_tbp_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
