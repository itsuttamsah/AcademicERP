-- Seed the default Finance hierarchy used by the Finance > Ledger page.
-- INSERT IGNORE keeps this migration safe for databases that already contain
-- one or more of these codes.

CREATE TABLE IF NOT EXISTS ledger_groups (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  type ENUM('Customer','Supplier','Cash','Bank','Income','Expense','Other') NOT NULL,
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE IF NOT EXISTS ledgers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  alias VARCHAR(255),
  code VARCHAR(50) NOT NULL UNIQUE,
  group_id INT NOT NULL,
  opening_balance DECIMAL(15,2) DEFAULT 0,
  dr_cr ENUM('Dr','Cr') NOT NULL,
  status ENUM('Active','Inactive') DEFAULT 'Active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (group_id) REFERENCES ledger_groups(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

INSERT IGNORE INTO ledger_groups (id, name, code, type, status) VALUES
  (1, 'Assets', 'AST', 'Other', 'Active'),
  (2, 'Current Assets', 'AST-CA', 'Other', 'Active'),
  (3, 'Cash-in-Hand', 'AST-CA-CASH', 'Cash', 'Active'),
  (4, 'Bank Accounts', 'AST-CA-BANK', 'Bank', 'Active'),
  (5, 'Student Receivables', 'AST-CA-AR', 'Customer', 'Active'),
  (6, 'Other Receivables', 'AST-CA-OR', 'Customer', 'Active'),
  (7, 'Fixed Assets', 'AST-FA', 'Other', 'Active'),
  (11, 'Liabilities', 'LIA', 'Other', 'Active'),
  (12, 'Current Liabilities', 'LIA-CL', 'Other', 'Active'),
  (16, 'Equity', 'EQU', 'Other', 'Active'),
  (19, 'Income', 'INC', 'Income', 'Active'),
  (20, 'Direct Income', 'INC-DIR', 'Income', 'Active'),
  (21, 'Indirect Income', 'INC-IND', 'Income', 'Active'),
  (22, 'Expenses', 'EXP', 'Expense', 'Active'),
  (23, 'Direct Expenses', 'EXP-DIR', 'Expense', 'Active'),
  (24, 'Indirect Expenses', 'EXP-IND', 'Expense', 'Active');

INSERT IGNORE INTO ledgers (id, name, alias, code, group_id, opening_balance, dr_cr, status) VALUES
  (1, 'Cash', NULL, 'CASH-001', 3, 0.00, 'Dr', 'Active'),
  (2, 'Bank - Main Account', NULL, 'BANK-001', 4, 0.00, 'Dr', 'Active'),
  (3, 'Student Receivables', NULL, 'AR-001', 5, 0.00, 'Dr', 'Active'),
  (4, 'Tuition Fee Income', NULL, 'INC-TUI-001', 20, 0.00, 'Cr', 'Active'),
  (5, 'Transport Fee Income', NULL, 'INC-TRN-001', 20, 0.00, 'Cr', 'Active'),
  (6, 'Fine Income', NULL, 'INC-FIN-001', 21, 0.00, 'Cr', 'Active'),
  (7, 'Student Fee Advance', NULL, 'ADV-001', 12, 0.00, 'Cr', 'Active');
