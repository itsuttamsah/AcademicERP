const express = require('express');
const router = express.Router();
const db = require('../mysqlClient');
const { requireRole } = require('../middleware/authorize');

const ensureTables = async () => {
  await db.query(`CREATE TABLE IF NOT EXISTS transport_routes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_code VARCHAR(50) NOT NULL UNIQUE,
    route_name VARCHAR(150) NOT NULL,
    direction ENUM('Pickup','Drop-off','Both') NOT NULL DEFAULT 'Both',
    start_point VARCHAR(255),
    end_point VARCHAR(255),
    estimated_distance DECIMAL(8,2) DEFAULT NULL,
    estimated_duration INT DEFAULT NULL,
    academic_year VARCHAR(20),
    status ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
    remarks VARCHAR(500),
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS transport_stops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_id INT NOT NULL,
    stop_name VARCHAR(150) NOT NULL,
    address VARCHAR(255),
    stop_order INT NOT NULL DEFAULT 1,
    pickup_time VARCHAR(10),
    dropoff_time VARCHAR(10),
    fare_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    one_way_fare DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    status ENUM('Active','Inactive') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE CASCADE,
    INDEX idx_transport_stops_route (route_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Dynamically add fare columns if they don't exist yet on existing tables
  try {
    const [cols] = await db.query(`SHOW COLUMNS FROM transport_stops LIKE 'fare_amount'`);
    if (cols.length === 0) {
      await db.query(`ALTER TABLE transport_stops ADD COLUMN fare_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER dropoff_time`);
    }
  } catch (_) {}
  try {
    const [cols] = await db.query(`SHOW COLUMNS FROM transport_stops LIKE 'one_way_fare'`);
    if (cols.length === 0) {
      await db.query(`ALTER TABLE transport_stops ADD COLUMN one_way_fare DECIMAL(10,2) NOT NULL DEFAULT 0.00 AFTER fare_amount`);
    }
  } catch (_) {}

  await db.query(`CREATE TABLE IF NOT EXISTS transport_vehicles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    vehicle_no VARCHAR(50) NOT NULL UNIQUE,
    registration_no VARCHAR(50),
    vehicle_type VARCHAR(100),
    capacity INT DEFAULT NULL,
    fuel_type VARCHAR(50),
    model VARCHAR(100),
    insurance_expiry VARCHAR(20),
    fitness_expiry VARCHAR(20),
    tax_expiry VARCHAR(20),
    status ENUM('Available','Assigned','Under Maintenance','Retired') NOT NULL DEFAULT 'Available',
    remarks VARCHAR(500),
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS transport_student_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    route_id INT NOT NULL,
    vehicle_id INT DEFAULT NULL,
    pickup_stop_id INT,
    dropoff_stop_id INT,
    service_type ENUM('One-way','Two-way') NOT NULL DEFAULT 'Two-way',
    monthly_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    start_date VARCHAR(20),
    end_date VARCHAR(20),
    status ENUM('Active','Suspended','Cancelled','Completed') NOT NULL DEFAULT 'Active',
    remarks VARCHAR(500),
    created_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_transport_student_year (student_id, academic_year),
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (route_id) REFERENCES transport_routes(id) ON DELETE RESTRICT,
    FOREIGN KEY (pickup_stop_id) REFERENCES transport_stops(id) ON DELETE SET NULL,
    FOREIGN KEY (dropoff_stop_id) REFERENCES transport_stops(id) ON DELETE SET NULL,
    INDEX idx_transport_assignment_year (academic_year)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  try {
    const [cols] = await db.query(`SHOW COLUMNS FROM transport_student_assignments LIKE 'vehicle_id'`);
    if (cols.length === 0) {
      await db.query(`ALTER TABLE transport_student_assignments ADD COLUMN vehicle_id INT DEFAULT NULL AFTER route_id, ADD INDEX idx_tsa_vehicle (vehicle_id)`);
    }
  } catch (_) {}

  // Route-Vehicle-Driver Assignment Table
  await db.query(`CREATE TABLE IF NOT EXISTS transport_route_assignments (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Vehicle Maintenance Logs
  await db.query(`CREATE TABLE IF NOT EXISTS transport_maintenance_logs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Vehicle Fuel Logs
  await db.query(`CREATE TABLE IF NOT EXISTS transport_fuel_logs (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Transport Bills
  await db.query(`CREATE TABLE IF NOT EXISTS transport_bills (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Bus Passes
  await db.query(`CREATE TABLE IF NOT EXISTS transport_bus_passes (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
};
ensureTables().catch((err) => console.error('[Transportation] ensureTables error:', err));

// ── ROUTES & STOPS ──────────────────────────────────────────────────────────
router.get('/routes', async (req, res, next) => {
  try {
    const [routes] = await db.query(`
      SELECT r.*, 
        COUNT(DISTINCT s.id) AS stop_count,
        COUNT(DISTINCT a.id) AS student_count,
        ra.vehicle_id,
        v.vehicle_no,
        CONCAT(d.first_name, ' ', IFNULL(d.last_name, '')) AS driver_name,
        d.contact_no AS driver_contact
      FROM transport_routes r 
      LEFT JOIN transport_stops s ON s.route_id = r.id
      LEFT JOIN transport_student_assignments a ON a.route_id = r.id AND a.status = 'Active'
      LEFT JOIN transport_route_assignments ra ON ra.route_id = r.id AND ra.status = 'Active'
      LEFT JOIN transport_vehicles v ON v.id = ra.vehicle_id
      LEFT JOIN teachers d ON d.id = ra.driver_id
      GROUP BY r.id 
      ORDER BY r.route_name ASC
    `);
    res.json(routes);
  } catch (error) { next(error); }
});

router.post('/routes', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { route_code, route_name, direction, start_point, end_point, estimated_distance, estimated_duration, academic_year, remarks } = req.body;
  if (!route_code || !route_name) return res.status(400).json({ error: 'Route code and route name are required' });
  try {
    const [result] = await db.query(`INSERT INTO transport_routes
      (route_code, route_name, direction, start_point, end_point, estimated_distance, estimated_duration, academic_year, remarks, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [route_code.trim(), route_name.trim(), direction || 'Both', start_point || null, end_point || null, estimated_distance || null, estimated_duration || null, academic_year || null, remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[route]] = await db.query('SELECT * FROM transport_routes WHERE id = ?', [result.insertId]);
    res.status(201).json(route);
  } catch (error) { next(error); }
});

router.put('/routes/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { route_code, route_name, direction, start_point, end_point, estimated_distance, estimated_duration, academic_year, status, remarks } = req.body;
  if (!route_code || !route_name) return res.status(400).json({ error: 'Route code and route name are required' });
  try {
    await db.query(`UPDATE transport_routes SET route_code=?, route_name=?, direction=?, start_point=?, end_point=?, estimated_distance=?, estimated_duration=?, academic_year=?, status=?, remarks=? WHERE id=?`,
      [route_code.trim(), route_name.trim(), direction || 'Both', start_point || null, end_point || null, estimated_distance || null, estimated_duration || null, academic_year || null, status || 'Active', remarks || null, req.params.id]);
    const [[route]] = await db.query('SELECT * FROM transport_routes WHERE id = ?', [req.params.id]);
    if (!route) return res.status(404).json({ error: 'Route not found' });
    res.json(route);
  } catch (error) { next(error); }
});

router.delete('/routes/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_routes WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// Stops on a Route
router.get('/routes/:routeId/stops', async (req, res, next) => {
  try {
    const [stops] = await db.query('SELECT * FROM transport_stops WHERE route_id = ? ORDER BY stop_order ASC, id ASC', [req.params.routeId]);
    res.json(stops);
  } catch (error) { next(error); }
});

router.post('/routes/:routeId/stops', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { stop_name, address, stop_order, pickup_time, dropoff_time, fare_amount, one_way_fare } = req.body;
  if (!stop_name) return res.status(400).json({ error: 'Stop name is required' });
  try {
    const [result] = await db.query(`INSERT INTO transport_stops (route_id, stop_name, address, stop_order, pickup_time, dropoff_time, fare_amount, one_way_fare) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.params.routeId, stop_name.trim(), address || null, Number(stop_order) || 1, pickup_time || null, dropoff_time || null, Number(fare_amount) || 0, Number(one_way_fare) || 0]);
    const [[stop]] = await db.query('SELECT * FROM transport_stops WHERE id = ?', [result.insertId]);
    res.status(201).json(stop);
  } catch (error) { next(error); }
});

router.put('/stops/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { stop_name, address, stop_order, pickup_time, dropoff_time, fare_amount, one_way_fare, status } = req.body;
  if (!stop_name) return res.status(400).json({ error: 'Stop name is required' });
  try {
    await db.query(`UPDATE transport_stops SET stop_name=?, address=?, stop_order=?, pickup_time=?, dropoff_time=?, fare_amount=?, one_way_fare=?, status=? WHERE id=?`,
      [stop_name.trim(), address || null, Number(stop_order) || 1, pickup_time || null, dropoff_time || null, Number(fare_amount) || 0, Number(one_way_fare) || 0, status || 'Active', req.params.id]);
    const [[stop]] = await db.query('SELECT * FROM transport_stops WHERE id = ?', [req.params.id]);
    if (!stop) return res.status(404).json({ error: 'Stop not found' });
    res.json(stop);
  } catch (error) { next(error); }
});

router.delete('/stops/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_stops WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// ── VEHICLES ───────────────────────────────────────────────────────────────
router.get('/vehicles', async (req, res, next) => {
  try {
    const [vehicles] = await db.query(`
      SELECT v.*,
        COUNT(DISTINCT a.id) AS assigned_students,
        tra.route_id AS assigned_route_id,
        r.route_name AS assigned_route_name,
        CONCAT(d.first_name, ' ', IFNULL(d.last_name, '')) AS driver_name,
        d.contact_no AS driver_contact
      FROM transport_vehicles v
      LEFT JOIN transport_route_assignments tra ON tra.vehicle_id = v.id AND tra.status = 'Active'
      LEFT JOIN transport_routes r ON r.id = tra.route_id
      LEFT JOIN teachers d ON d.id = tra.driver_id
      LEFT JOIN transport_student_assignments a ON (a.vehicle_id = v.id OR (a.vehicle_id IS NULL AND a.route_id = tra.route_id)) AND a.status = 'Active'
      GROUP BY v.id
      ORDER BY v.vehicle_no ASC
    `);
    res.json(vehicles);
  } catch (error) { next(error); }
});

router.post('/vehicles', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_no, registration_no, vehicle_type, capacity, fuel_type, model, insurance_expiry, fitness_expiry, tax_expiry, status, remarks } = req.body;
  if (!vehicle_no) return res.status(400).json({ error: 'Vehicle number is required' });
  try {
    const [result] = await db.query(`INSERT INTO transport_vehicles
      (vehicle_no, registration_no, vehicle_type, capacity, fuel_type, model, insurance_expiry, fitness_expiry, tax_expiry, status, remarks, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [vehicle_no.trim(), registration_no || null, vehicle_type || null, capacity || null, fuel_type || null, model || null, insurance_expiry || null, fitness_expiry || null, tax_expiry || null, status || 'Available', remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[vehicle]] = await db.query('SELECT * FROM transport_vehicles WHERE id = ?', [result.insertId]);
    res.status(201).json(vehicle);
  } catch (error) { next(error); }
});

router.put('/vehicles/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_no, registration_no, vehicle_type, capacity, fuel_type, model, insurance_expiry, fitness_expiry, tax_expiry, status, remarks } = req.body;
  if (!vehicle_no) return res.status(400).json({ error: 'Vehicle number is required' });
  try {
    await db.query(`UPDATE transport_vehicles SET vehicle_no=?, registration_no=?, vehicle_type=?, capacity=?, fuel_type=?, model=?, insurance_expiry=?, fitness_expiry=?, tax_expiry=?, status=?, remarks=? WHERE id=?`,
      [vehicle_no.trim(), registration_no || null, vehicle_type || null, capacity || null, fuel_type || null, model || null, insurance_expiry || null, fitness_expiry || null, tax_expiry || null, status || 'Available', remarks || null, req.params.id]);
    const [[vehicle]] = await db.query('SELECT * FROM transport_vehicles WHERE id = ?', [req.params.id]);
    if (!vehicle) return res.status(404).json({ error: 'Vehicle not found' });
    res.json(vehicle);
  } catch (error) { next(error); }
});

router.delete('/vehicles/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_vehicles WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// ── ROUTE-VEHICLE-DRIVER ASSIGNMENTS ────────────────────────────────────────
router.get('/route-assignments', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.academic_year) { where += ' AND tra.academic_year = ?'; params.push(req.query.academic_year); }
    const [rows] = await db.query(`
      SELECT tra.*,
        r.route_name, r.route_code,
        v.vehicle_no, v.capacity, v.model AS vehicle_model,
        CONCAT(d.first_name, ' ', IFNULL(d.last_name, '')) AS driver_name,
        d.contact_no AS driver_contact,
        d.license_no AS driver_license,
        d.license_expiry_date AS driver_license_expiry,
        CONCAT(h.first_name, ' ', IFNULL(h.last_name, '')) AS helper_name,
        h.contact_no AS helper_contact,
        COUNT(DISTINCT a.id) AS assigned_students
      FROM transport_route_assignments tra
      JOIN transport_routes r ON r.id = tra.route_id
      JOIN transport_vehicles v ON v.id = tra.vehicle_id
      LEFT JOIN teachers d ON d.id = tra.driver_id
      LEFT JOIN teachers h ON h.id = tra.helper_id
      LEFT JOIN transport_student_assignments a ON a.route_id = r.id AND a.status = 'Active'
      WHERE ${where}
      GROUP BY tra.id
      ORDER BY r.route_name ASC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/route-assignments', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { academic_year, route_id, vehicle_id, driver_id, helper_id, status, remarks } = req.body;
  if (!route_id || !vehicle_id) {
    return res.status(400).json({ error: 'Route and vehicle are required' });
  }
  const year = academic_year || 'Ongoing';
  try {
    const [result] = await db.query(`INSERT INTO transport_route_assignments
      (academic_year, route_id, vehicle_id, driver_id, helper_id, status, remarks, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [year, route_id, vehicle_id, driver_id || null, helper_id || null, status || 'Active', remarks || null, req.user?.displayName || req.user?.username || 'System']);
    
    // Update vehicle status to Assigned if active
    if (status !== 'Inactive') {
      await db.query(`UPDATE transport_vehicles SET status = 'Assigned' WHERE id = ?`, [vehicle_id]);
    }

    const [[created]] = await db.query('SELECT * FROM transport_route_assignments WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (error) { next(error); }
});

router.put('/route-assignments/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { academic_year, route_id, vehicle_id, driver_id, helper_id, status, remarks } = req.body;
  if (!route_id || !vehicle_id) {
    return res.status(400).json({ error: 'Route and vehicle are required' });
  }
  const year = academic_year || 'Ongoing';
  try {
    await db.query(`UPDATE transport_route_assignments SET academic_year=?, route_id=?, vehicle_id=?, driver_id=?, helper_id=?, status=?, remarks=? WHERE id=?`,
      [year, route_id, vehicle_id, driver_id || null, helper_id || null, status || 'Active', remarks || null, req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM transport_route_assignments WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/route-assignments/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const [[tra]] = await db.query('SELECT vehicle_id FROM transport_route_assignments WHERE id = ?', [req.params.id]);
    await db.query('DELETE FROM transport_route_assignments WHERE id = ?', [req.params.id]);
    if (tra?.vehicle_id) {
      await db.query(`UPDATE transport_vehicles SET status = 'Available' WHERE id = ? AND status = 'Assigned'`, [tra.vehicle_id]);
    }
    res.json({ success: true });
  } catch (error) { next(error); }
});

// ── STUDENT ASSIGNMENTS ─────────────────────────────────────────────────────
router.get('/assignments', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.academic_year) { where += ' AND a.academic_year = ?'; params.push(req.query.academic_year); }
    if (req.query.route_id) { where += ' AND a.route_id = ?'; params.push(req.query.route_id); }
    if (req.query.vehicle_id) { where += ' AND (a.vehicle_id = ? OR tra.vehicle_id = ?)'; params.push(req.query.vehicle_id, req.query.vehicle_id); }
    if (req.query.status) { where += ' AND a.status = ?'; params.push(req.query.status); }

    const [rows] = await db.query(`
      SELECT a.*, 
        CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
        s.registration_no, s.roll_no, s.blood_group,
        s.contact_no, s.father_contact, s.mother_contact, s.guardian_contact,
        c.name AS class_name, sec.name AS section_name, 
        r.route_name, r.route_code,
        ps.stop_name AS pickup_stop_name, ps.pickup_time, ps.fare_amount AS stop_fare,
        ds.stop_name AS dropoff_stop_name, ds.dropoff_time,
        COALESCE(v.vehicle_no, rv.vehicle_no) AS vehicle_no,
        COALESCE(a.vehicle_id, tra.vehicle_id) AS effective_vehicle_id,
        CONCAT(d.first_name, ' ', IFNULL(d.last_name, '')) AS driver_name,
        d.contact_no AS driver_contact
      FROM transport_student_assignments a 
      JOIN students s ON s.id = a.student_id
      LEFT JOIN classes c ON c.id = s.class_id 
      LEFT JOIN sections sec ON sec.id = s.section_id
      JOIN transport_routes r ON r.id = a.route_id 
      LEFT JOIN transport_stops ps ON ps.id = a.pickup_stop_id
      LEFT JOIN transport_stops ds ON ds.id = a.dropoff_stop_id 
      LEFT JOIN transport_vehicles v ON v.id = a.vehicle_id
      LEFT JOIN transport_route_assignments tra ON tra.route_id = a.route_id AND tra.status = 'Active'
      LEFT JOIN transport_vehicles rv ON rv.id = tra.vehicle_id
      LEFT JOIN teachers d ON d.id = tra.driver_id
      WHERE ${where}
      ORDER BY a.status ASC, student_name ASC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/assignments', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { student_id, academic_year, route_id, vehicle_id, pickup_stop_id, dropoff_stop_id, service_type, monthly_fee, start_date, end_date, status, remarks } = req.body;
  if (!student_id || !academic_year || !route_id) return res.status(400).json({ error: 'Student, academic year, and route are required' });
  try {
    // If monthly fee is not given, auto-resolve from stop fare
    let finalFee = Number(monthly_fee);
    if (!finalFee && pickup_stop_id) {
      const [[stop]] = await db.query('SELECT fare_amount, one_way_fare FROM transport_stops WHERE id = ?', [pickup_stop_id]);
      if (stop) {
        finalFee = service_type === 'One-way' && Number(stop.one_way_fare) > 0 ? Number(stop.one_way_fare) : Number(stop.fare_amount || 0);
      }
    }

    const [result] = await db.query(`INSERT INTO transport_student_assignments
      (student_id, academic_year, route_id, vehicle_id, pickup_stop_id, dropoff_stop_id, service_type, monthly_fee, start_date, end_date, status, remarks, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [student_id, academic_year, route_id, vehicle_id || null, pickup_stop_id || null, dropoff_stop_id || null, service_type || 'Two-way', finalFee || 0, start_date || null, end_date || null, status || 'Active', remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[assignment]] = await db.query('SELECT * FROM transport_student_assignments WHERE id = ?', [result.insertId]);
    res.status(201).json(assignment);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'This student already has an assignment for that academic year' });
    next(error);
  }
});

router.put('/assignments/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { student_id, academic_year, route_id, vehicle_id, pickup_stop_id, dropoff_stop_id, service_type, monthly_fee, start_date, end_date, status, remarks } = req.body;
  if (!student_id || !academic_year || !route_id) return res.status(400).json({ error: 'Student, academic year, and route are required' });
  try {
    await db.query(`UPDATE transport_student_assignments SET student_id=?, academic_year=?, route_id=?, vehicle_id=?, pickup_stop_id=?, dropoff_stop_id=?, service_type=?, monthly_fee=?, start_date=?, end_date=?, status=?, remarks=? WHERE id=?`,
      [student_id, academic_year, route_id, vehicle_id || null, pickup_stop_id || null, dropoff_stop_id || null, service_type || 'Two-way', Number(monthly_fee) || 0, start_date || null, end_date || null, status || 'Active', remarks || null, req.params.id]);
    const [[assignment]] = await db.query('SELECT * FROM transport_student_assignments WHERE id = ?', [req.params.id]);
    if (!assignment) return res.status(404).json({ error: 'Assignment not found' });
    res.json(assignment);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'This student already has an assignment for that academic year' });
    next(error);
  }
});

router.delete('/assignments/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_student_assignments WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// Bulk student transport assignment
router.post('/assignments/bulk', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { student_ids, academic_year, route_id, vehicle_id, pickup_stop_id, dropoff_stop_id, service_type, monthly_fee, start_date } = req.body;
  if (!Array.isArray(student_ids) || student_ids.length === 0 || !academic_year || !route_id) {
    return res.status(400).json({ error: 'student_ids array, academic_year, and route_id are required' });
  }
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let finalFee = Number(monthly_fee);
    if (!finalFee && pickup_stop_id) {
      const [[stop]] = await conn.query('SELECT fare_amount, one_way_fare FROM transport_stops WHERE id = ?', [pickup_stop_id]);
      if (stop) {
        finalFee = service_type === 'One-way' && Number(stop.one_way_fare) > 0 ? Number(stop.one_way_fare) : Number(stop.fare_amount || 0);
      }
    }

    let inserted = 0;
    let updated = 0;
    for (const sid of student_ids) {
      const [existing] = await conn.query('SELECT id FROM transport_student_assignments WHERE student_id = ? AND academic_year = ?', [sid, academic_year]);
      if (existing.length > 0) {
        await conn.query(`UPDATE transport_student_assignments SET route_id=?, vehicle_id=?, pickup_stop_id=?, dropoff_stop_id=?, service_type=?, monthly_fee=?, start_date=?, status='Active' WHERE id=?`,
          [route_id, vehicle_id || null, pickup_stop_id || null, dropoff_stop_id || null, service_type || 'Two-way', finalFee || 0, start_date || null, existing[0].id]);
        updated++;
      } else {
        await conn.query(`INSERT INTO transport_student_assignments (student_id, academic_year, route_id, vehicle_id, pickup_stop_id, dropoff_stop_id, service_type, monthly_fee, start_date, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?)`,
          [sid, academic_year, route_id, vehicle_id || null, pickup_stop_id || null, dropoff_stop_id || null, service_type || 'Two-way', finalFee || 0, start_date || null, req.user?.displayName || req.user?.username || 'System']);
        inserted++;
      }
    }
    await conn.commit();
    res.json({ success: true, inserted, updated, total: student_ids.length });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
});

// ── EXPIRY ALERTS ───────────────────────────────────────────────────────────
router.get('/alerts/expiries', async (req, res, next) => {
  try {
    const [vehicles] = await db.query(`SELECT id, vehicle_no, model, insurance_expiry, fitness_expiry, tax_expiry FROM transport_vehicles WHERE status != 'Retired'`);
    res.json(vehicles);
  } catch (error) { next(error); }
});

// ── VEHICLE MAINTENANCE & FUEL ──────────────────────────────────────────────
router.get('/maintenance', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.vehicle_id) { where += ' AND m.vehicle_id = ?'; params.push(req.query.vehicle_id); }
    const [rows] = await db.query(`
      SELECT m.*, v.vehicle_no, v.model AS vehicle_model
      FROM transport_maintenance_logs m
      JOIN transport_vehicles v ON v.id = m.vehicle_id
      WHERE ${where}
      ORDER BY m.service_date DESC, m.id DESC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/maintenance', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_id, service_date, service_type, odometer_reading, service_center, cost, description, invoice_no, status } = req.body;
  if (!vehicle_id || !service_date || !service_type) return res.status(400).json({ error: 'Vehicle, service date, and service type are required' });
  try {
    const [result] = await db.query(`INSERT INTO transport_maintenance_logs
      (vehicle_id, service_date, service_type, odometer_reading, service_center, cost, description, invoice_no, status, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [vehicle_id, service_date, service_type, odometer_reading || null, service_center || null, Number(cost) || 0, description || null, invoice_no || null, status || 'Completed', req.user?.displayName || req.user?.username || 'System']);
    const [[created]] = await db.query('SELECT * FROM transport_maintenance_logs WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (error) { next(error); }
});

router.put('/maintenance/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_id, service_date, service_type, odometer_reading, service_center, cost, description, invoice_no, status } = req.body;
  if (!vehicle_id || !service_date || !service_type) return res.status(400).json({ error: 'Vehicle, service date, and service type are required' });
  try {
    await db.query(`UPDATE transport_maintenance_logs SET
      vehicle_id=?, service_date=?, service_type=?, odometer_reading=?, service_center=?, cost=?, description=?, invoice_no=?, status=?
      WHERE id=?`,
      [vehicle_id, service_date, service_type, odometer_reading || null, service_center || null, Number(cost) || 0, description || null, invoice_no || null, status || 'Completed', req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM transport_maintenance_logs WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/maintenance/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_maintenance_logs WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

router.get('/fuel', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.vehicle_id) { where += ' AND f.vehicle_id = ?'; params.push(req.query.vehicle_id); }
    const [rows] = await db.query(`
      SELECT f.*, v.vehicle_no, v.model AS vehicle_model
      FROM transport_fuel_logs f
      JOIN transport_vehicles v ON v.id = f.vehicle_id
      WHERE ${where}
      ORDER BY f.log_date DESC, f.id DESC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/fuel', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_id, log_date, fuel_type, quantity_liters, rate_per_liter, total_cost, odometer_reading, fuel_station, slip_no, remarks } = req.body;
  if (!vehicle_id || !log_date || !quantity_liters || !rate_per_liter) return res.status(400).json({ error: 'Vehicle, date, quantity, and rate are required' });
  try {
    const total = total_cost ? Number(total_cost) : (Number(quantity_liters) * Number(rate_per_liter));
    const [result] = await db.query(`INSERT INTO transport_fuel_logs
      (vehicle_id, log_date, fuel_type, quantity_liters, rate_per_liter, total_cost, odometer_reading, fuel_station, slip_no, remarks, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [vehicle_id, log_date, fuel_type || 'Diesel', Number(quantity_liters), Number(rate_per_liter), total, odometer_reading || null, fuel_station || null, slip_no || null, remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[created]] = await db.query('SELECT * FROM transport_fuel_logs WHERE id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (error) { next(error); }
});

router.put('/fuel/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { vehicle_id, log_date, fuel_type, quantity_liters, rate_per_liter, total_cost, odometer_reading, fuel_station, slip_no, remarks } = req.body;
  if (!vehicle_id || !log_date || !quantity_liters || !rate_per_liter) return res.status(400).json({ error: 'Vehicle, date, quantity, and rate are required' });
  try {
    const total = total_cost ? Number(total_cost) : (Number(quantity_liters) * Number(rate_per_liter));
    await db.query(`UPDATE transport_fuel_logs SET
      vehicle_id=?, log_date=?, fuel_type=?, quantity_liters=?, rate_per_liter=?, total_cost=?, odometer_reading=?, fuel_station=?, slip_no=?, remarks=?
      WHERE id=?`,
      [vehicle_id, log_date, fuel_type || 'Diesel', Number(quantity_liters), Number(rate_per_liter), total, odometer_reading || null, fuel_station || null, slip_no || null, remarks || null, req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM transport_fuel_logs WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/fuel/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_fuel_logs WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// ── TRANSPORT BILLING ────────────────────────────────────────────────────────
router.get('/bills', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.academic_year) { where += ' AND tb.academic_year = ?'; params.push(req.query.academic_year); }
    if (req.query.bill_month) { where += ' AND tb.bill_month = ?'; params.push(req.query.bill_month); }
    if (req.query.status) { where += ' AND tb.status = ?'; params.push(req.query.status); }
    if (req.query.student_id) { where += ' AND tb.student_id = ?'; params.push(req.query.student_id); }
    const [rows] = await db.query(`
      SELECT tb.*,
        CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
        s.registration_no, s.roll_no,
        c.name AS class_name, sec.name AS section_name,
        r.route_name, r.route_code,
        ps.stop_name AS pickup_stop_name
      FROM transport_bills tb
      JOIN students s ON s.id = tb.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN transport_routes r ON r.id = tb.route_id
      LEFT JOIN transport_stops ps ON ps.id = tb.pickup_stop_id
      WHERE ${where}
      ORDER BY tb.bill_month DESC, student_name ASC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/bills', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { student_id, academic_year, bill_month, bill_date, route_id, pickup_stop_id, service_type, monthly_fee, discount, fine, remarks } = req.body;
  if (!student_id || !academic_year || !bill_month || !bill_date) return res.status(400).json({ error: 'student_id, academic_year, bill_month, and bill_date are required' });
  try {
    const [result] = await db.query(`INSERT INTO transport_bills
      (student_id, academic_year, bill_month, bill_date, route_id, pickup_stop_id, service_type, monthly_fee, discount, fine, status, remarks, generated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Unpaid', ?, ?)`,
      [student_id, academic_year, bill_month, bill_date, route_id || null, pickup_stop_id || null, service_type || 'Two-way', Number(monthly_fee) || 0, Number(discount) || 0, Number(fine) || 0, remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[bill]] = await db.query('SELECT * FROM transport_bills WHERE id = ?', [result.insertId]);
    res.status(201).json(bill);
  } catch (error) { next(error); }
});

// Bulk bill generation for all active transport students
router.post('/bills/bulk-generate', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { academic_year, bill_month, bill_date } = req.body;
  if (!academic_year || !bill_month || !bill_date) return res.status(400).json({ error: 'academic_year, bill_month, and bill_date are required' });
  try {
    // Get all active student assignments
    const [assignments] = await db.query(`SELECT * FROM transport_student_assignments WHERE academic_year = ? AND status = 'Active'`, [academic_year]);
    let generated = 0, skipped = 0;
    for (const a of assignments) {
      // Check if bill already exists for this student + month
      const [existing] = await db.query('SELECT id FROM transport_bills WHERE student_id = ? AND bill_month = ? AND academic_year = ?', [a.student_id, bill_month, academic_year]);
      if (existing.length > 0) { skipped++; continue; }
      await db.query(`INSERT INTO transport_bills (student_id, assignment_id, academic_year, bill_month, bill_date, route_id, pickup_stop_id, service_type, monthly_fee, status, generated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Unpaid', ?)`,
        [a.student_id, a.id, academic_year, bill_month, bill_date, a.route_id, a.pickup_stop_id || null, a.service_type || 'Two-way', Number(a.monthly_fee) || 0, req.user?.displayName || req.user?.username || 'System']);
      generated++;
    }
    res.json({ success: true, generated, skipped, total: assignments.length });
  } catch (error) { next(error); }
});

router.put('/bills/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { monthly_fee, discount, fine, paid_amount, payment_date, payment_mode, receipt_no, status, remarks } = req.body;
  try {
    const paidAmt = Number(paid_amount) || 0;
    let billStatus = status || 'Unpaid';
    const [[current]] = await db.query('SELECT * FROM transport_bills WHERE id = ?', [req.params.id]);
    if (!current) return res.status(404).json({ error: 'Bill not found' });
    const netAmt = Number(monthly_fee ?? current.monthly_fee) - Number(discount ?? current.discount) + Number(fine ?? current.fine);
    if (paidAmt >= netAmt && paidAmt > 0) billStatus = 'Paid';
    else if (paidAmt > 0 && paidAmt < netAmt) billStatus = 'Partial';
    await db.query(`UPDATE transport_bills SET monthly_fee=?, discount=?, fine=?, paid_amount=?, payment_date=?, payment_mode=?, receipt_no=?, status=?, remarks=? WHERE id=?`,
      [Number(monthly_fee ?? current.monthly_fee), Number(discount ?? current.discount) || 0, Number(fine ?? current.fine) || 0, paidAmt, payment_date || null, payment_mode || null, receipt_no || null, billStatus, remarks !== undefined ? remarks : current.remarks, req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM transport_bills WHERE id = ?', [req.params.id]);
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/bills/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_bills WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

// ── BUS PASSES ────────────────────────────────────────────────────────────────
router.get('/passes', async (req, res, next) => {
  try {
    const params = [];
    let where = '1=1';
    if (req.query.academic_year) { where += ' AND bp.academic_year = ?'; params.push(req.query.academic_year); }
    if (req.query.status) { where += ' AND bp.status = ?'; params.push(req.query.status); }
    if (req.query.student_id) { where += ' AND bp.student_id = ?'; params.push(req.query.student_id); }
    const [rows] = await db.query(`
      SELECT bp.*,
        CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS student_name,
        s.registration_no, s.roll_no, s.photo AS student_photo,
        s.father_name,
        COALESCE(s.contact_no, s.father_contact, s.mother_contact, s.guardian_contact) AS contact_no,
        c.name AS class_name, sec.name AS section_name,
        r.route_name, r.route_code,
        ps.stop_name AS pickup_stop_name,
        COALESCE(ds.stop_name, ps.stop_name) AS dropoff_stop_name,
        COALESCE(v.vehicle_no, r.route_code) AS bus_no
      FROM transport_bus_passes bp
      JOIN students s ON s.id = bp.student_id
      LEFT JOIN classes c ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN transport_routes r ON r.id = bp.route_id
      LEFT JOIN transport_stops ps ON ps.id = bp.pickup_stop_id
      LEFT JOIN transport_student_assignments sa ON sa.id = bp.assignment_id
      LEFT JOIN transport_stops ds ON ds.id = sa.dropoff_stop_id
      LEFT JOIN transport_vehicles v ON v.id = sa.vehicle_id
      WHERE ${where}
      ORDER BY bp.created_at DESC
    `, params);
    res.json(rows);
  } catch (error) { next(error); }
});

router.post('/passes', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { student_id, assignment_id, academic_year, pass_no, route_id, pickup_stop_id, service_type, issue_date, valid_from, valid_until, pass_type, remarks } = req.body;
  if (!student_id || !academic_year || !valid_from || !valid_until) return res.status(400).json({ error: 'student_id, academic_year, valid_from, and valid_until are required' });
  try {
    // Auto-generate pass number if not provided
    let finalPassNo = pass_no;
    if (!finalPassNo) {
      const [[cnt]] = await db.query('SELECT COUNT(*) AS cnt FROM transport_bus_passes');
      finalPassNo = `BP-${String(Number(cnt.cnt) + 1).padStart(5, '0')}`;
    }
    const [result] = await db.query(`INSERT INTO transport_bus_passes
      (student_id, assignment_id, academic_year, pass_no, route_id, pickup_stop_id, service_type, issue_date, valid_from, valid_until, pass_type, status, remarks, issued_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`,
      [student_id, assignment_id || null, academic_year, finalPassNo, route_id || null, pickup_stop_id || null, service_type || 'Two-way', issue_date || valid_from, valid_from, valid_until, pass_type || 'Monthly', remarks || null, req.user?.displayName || req.user?.username || 'System']);
    const [[pass]] = await db.query('SELECT * FROM transport_bus_passes WHERE id = ?', [result.insertId]);
    res.status(201).json(pass);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'A pass with that pass number already exists' });
    next(error);
  }
});

router.put('/passes/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { route_id, pickup_stop_id, service_type, valid_from, valid_until, pass_type, status, remarks } = req.body;
  try {
    await db.query(`UPDATE transport_bus_passes SET route_id=?, pickup_stop_id=?, service_type=?, valid_from=?, valid_until=?, pass_type=?, status=?, remarks=? WHERE id=?`,
      [route_id || null, pickup_stop_id || null, service_type || 'Two-way', valid_from, valid_until, pass_type || 'Monthly', status || 'Active', remarks || null, req.params.id]);
    const [[updated]] = await db.query('SELECT * FROM transport_bus_passes WHERE id = ?', [req.params.id]);
    if (!updated) return res.status(404).json({ error: 'Pass not found' });
    res.json(updated);
  } catch (error) { next(error); }
});

router.delete('/passes/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try { await db.query('DELETE FROM transport_bus_passes WHERE id = ?', [req.params.id]); res.json({ success: true }); }
  catch (error) { next(error); }
});

module.exports = router;
