-- ============================================================================
-- Migration 0042: Transportation Module Enhancements
-- 1. Stop-wise Fare Support (fare_amount, one_way_fare in transport_stops)
-- 2. Vehicle linkage in Student Transport Assignments (vehicle_id)
-- 3. Route-Vehicle-Driver Mapping (transport_route_assignments)
-- 4. Vehicle Maintenance & Fuel Tracking
-- ============================================================================

-- 1. Add fare fields to transport_stops if they do not exist
SET @col_fare = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transport_stops' AND COLUMN_NAME = 'fare_amount');
SET @sql_fare = IF(@col_fare = 0, 'ALTER TABLE transport_stops ADD COLUMN fare_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER dropoff_time', 'SELECT 1');
PREPARE stmt_fare FROM @sql_fare;
EXECUTE stmt_fare;
DEALLOCATE PREPARE stmt_fare;

SET @col_owfare = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transport_stops' AND COLUMN_NAME = 'one_way_fare');
SET @sql_owfare = IF(@col_owfare = 0, 'ALTER TABLE transport_stops ADD COLUMN one_way_fare DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER fare_amount', 'SELECT 1');
PREPARE stmt_owfare FROM @sql_owfare;
EXECUTE stmt_owfare;
DEALLOCATE PREPARE stmt_owfare;

-- 2. Add vehicle_id to transport_student_assignments if it does not exist
SET @col_veh = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transport_student_assignments' AND COLUMN_NAME = 'vehicle_id');
SET @sql_veh = IF(@col_veh = 0, 'ALTER TABLE transport_student_assignments ADD COLUMN vehicle_id INT DEFAULT NULL AFTER route_id, ADD INDEX idx_tsa_vehicle (vehicle_id)', 'SELECT 1');
PREPARE stmt_veh FROM @sql_veh;
EXECUTE stmt_veh;
DEALLOCATE PREPARE stmt_veh;

-- 3. Route-Vehicle-Driver Assignment Table
CREATE TABLE IF NOT EXISTS transport_route_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  academic_year VARCHAR(20) NOT NULL,
  route_id INT NOT NULL,
  vehicle_id INT NOT NULL,
  driver_id INT DEFAULT NULL,
  helper_id INT DEFAULT NULL,
  status ENUM('Active', 'Inactive') NOT NULL DEFAULT 'Active',
  remarks VARCHAR(500) DEFAULT NULL,
  created_by VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE CASCADE,
  FOREIGN KEY (vehicle_id) REFERENCES transport_vehicles(id) ON DELETE RESTRICT,
  INDEX idx_tra_academic_year (academic_year),
  INDEX idx_tra_route (route_id),
  INDEX idx_tra_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Vehicle Maintenance & Expense Logs
CREATE TABLE IF NOT EXISTS transport_maintenance_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT NOT NULL,
  service_date VARCHAR(20) NOT NULL,
  service_type VARCHAR(100) NOT NULL,
  odometer_reading INT DEFAULT NULL,
  service_center VARCHAR(150) DEFAULT NULL,
  cost DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  description TEXT DEFAULT NULL,
  invoice_no VARCHAR(50) DEFAULT NULL,
  status ENUM('Completed', 'In Progress', 'Scheduled') NOT NULL DEFAULT 'Completed',
  created_by VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (vehicle_id) REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  INDEX idx_tml_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Vehicle Fuel Logs
CREATE TABLE IF NOT EXISTS transport_fuel_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  vehicle_id INT NOT NULL,
  log_date VARCHAR(20) NOT NULL,
  fuel_type VARCHAR(50) DEFAULT 'Diesel',
  quantity_liters DECIMAL(8,2) NOT NULL,
  rate_per_liter DECIMAL(8,2) NOT NULL,
  total_cost DECIMAL(12,2) NOT NULL,
  odometer_reading INT DEFAULT NULL,
  fuel_station VARCHAR(150) DEFAULT NULL,
  slip_no VARCHAR(50) DEFAULT NULL,
  remarks VARCHAR(500) DEFAULT NULL,
  created_by VARCHAR(100) DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (vehicle_id) REFERENCES transport_vehicles(id) ON DELETE CASCADE,
  INDEX idx_tfl_vehicle (vehicle_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
