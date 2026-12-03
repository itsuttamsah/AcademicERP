-- =====================================================================
-- Academic ERP — Fees Schema Addendum
-- =====================================================================
-- Two tables that backend/routes/fees/fee_ledger.js self-creates at
-- startup (ensureTable()) but were NOT present in the school.sql
-- structure export used to build 0006_fees_schema.sql — the export
-- pre-dates fee_ledger.js. Definitions here are copied exactly from
-- that self-creation code, not inferred.
--
-- Safe to re-run: CREATE TABLE IF NOT EXISTS.
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;

-- ---------------------------------------------------------------------
-- Table: fee_ledger_credits
-- Manual credit entries against a student's fee ledger (cash receive,
-- bank cheque, online pay, discount) — see ALLOWED_PARTICULARS in
-- backend/routes/fees/fee_ledger.js.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS fee_ledger_credits (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  entry_date VARCHAR(20) NOT NULL,
  particulars VARCHAR(50) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  remarks VARCHAR(255),
  created_by VARCHAR(100),
  bill_upto VARCHAR(100),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_student_id (student_id)
);

-- ---------------------------------------------------------------------
-- Table: payment_allocations
-- How a single credit entry is split across fee items/fines when it's
-- applied — one credit can pay down several line items at once.
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS payment_allocations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  credit_id INT NOT NULL,
  item_name VARCHAR(255) NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_credit_id (credit_id),
  FOREIGN KEY (credit_id) REFERENCES fee_ledger_credits(id) ON DELETE CASCADE
);

SET FOREIGN_KEY_CHECKS = 1;
