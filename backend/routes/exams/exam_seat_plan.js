const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

router.use((req, res, next) => {
  if (req.headers['x-app-platform'] === 'mobile') {
    return res.status(403).json({ error: 'Exam seat plan is available on the web only.' });
  }
  next();
});

// --- Exam Rooms API ---
router.get('/rooms', async (req, res, next) => {
  const { exam_id, shift_id } = req.query;
  if (!exam_id || !shift_id) return res.status(400).json({ error: 'exam_id and shift_id required' });

  try {
    const [rows] = await db.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [exam_id, shift_id]
    );
    
    const rooms = rows.map(r => ({
      ...r,
      blank_classes: typeof r.blank_classes === 'string' ? JSON.parse(r.blank_classes) : (r.blank_classes || [])
    }));
    res.json(rooms);
  } catch (err) {
    next(err);
  }
});

router.post('/rooms', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { 
    exam_id, shift_id, room_no, class_section_id, layout_type, 
    rows_left, rows_right, rows_single, students_per_bench, 
    capacity_blank, blank_classes, capacity,
    orientation_left, orientation_right
  } = req.body;

  try {
    const blankJson = JSON.stringify(blank_classes || []);
    const [result] = await db.query(
      `INSERT INTO exam_rooms (
        exam_id, shift_id, room_no, class_section_id, layout_type,
        rows_left, rows_right, rows_single, students_per_bench,
        capacity_blank, blank_classes, capacity,
        orientation_left, orientation_right
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        exam_id, shift_id, room_no, class_section_id || null, layout_type,
        rows_left || 0, rows_right || 0, rows_single || 0, students_per_bench || 0,
        capacity_blank || 0, blankJson, capacity || 0,
        orientation_left || 'horizontal', orientation_right || 'horizontal'
      ]
    );
    res.json({ id: result.insertId, message: 'Room added successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'A room with this number already exists for this shift.' });
    }
    next(err);
  }
});

router.put('/rooms/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { 
    room_no, class_section_id, layout_type, 
    rows_left, rows_right, rows_single, students_per_bench, 
    capacity_blank, blank_classes, capacity,
    orientation_left, orientation_right
  } = req.body;

  try {
    const blankJson = JSON.stringify(blank_classes || []);
    await db.query(
      `UPDATE exam_rooms SET 
        room_no = ?, class_section_id = ?, layout_type = ?,
        rows_left = ?, rows_right = ?, rows_single = ?, students_per_bench = ?,
        capacity_blank = ?, blank_classes = ?, capacity = ?,
        orientation_left = ?, orientation_right = ?
       WHERE id = ?`,
      [
        room_no, class_section_id || null, layout_type,
        rows_left || 0, rows_right || 0, rows_single || 0, students_per_bench || 0,
        capacity_blank || 0, blankJson, capacity || 0,
        orientation_left || 'horizontal', orientation_right || 'horizontal',
        req.params.id
      ]
    );
    res.json({ message: 'Room updated successfully' });
  } catch (err) {
    next(err);
  }
});

router.delete('/rooms/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM exam_rooms WHERE id = ?', [req.params.id]);
    res.json({ message: 'Room deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// --- Transfer Room Setup (copy rooms from one exam+shift to another) ---
router.post('/rooms/transfer', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { fromExam, fromShift, toExam, toShift } = req.body;
  if (!fromExam || !fromShift || !toExam || !toShift) {
    return res.status(400).json({ error: 'fromExam, fromShift, toExam, and toShift are required.' });
  }
  if (fromExam === toExam && fromShift === toShift) {
    return res.status(400).json({ error: 'Source and Target cannot be identical.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // Fetch source rooms
    const [sourceRooms] = await conn.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [fromExam, fromShift]
    );

    if (sourceRooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'No rooms found in the source configuration.' });
    }

    // Delete existing target rooms (+ allocations via cascade or manual)
    const [existingTarget] = await conn.query(
      'SELECT id FROM exam_rooms WHERE exam_id = ? AND shift_id = ?',
      [toExam, toShift]
    );
    if (existingTarget.length > 0) {
      const targetIds = existingTarget.map(r => r.id);
      await conn.query('DELETE FROM exam_room_allocations WHERE room_id IN (?)', [targetIds]);
      await conn.query('DELETE FROM exam_rooms WHERE exam_id = ? AND shift_id = ?', [toExam, toShift]);
    }

    // Delete existing room details for target
    await conn.query(
      'DELETE FROM exam_room_details WHERE exam_id = ? AND shift_id = ?',
      [toExam, toShift]
    );

    // Build old-id → new-id map for copying room details
    const idMap = {};
    for (const room of sourceRooms) {
      const blankJson = typeof room.blank_classes === 'string'
        ? room.blank_classes
        : JSON.stringify(room.blank_classes || []);
      const [result] = await conn.query(
        `INSERT INTO exam_rooms (
          exam_id, shift_id, room_no, class_section_id, layout_type,
          rows_left, rows_right, rows_single, students_per_bench,
          capacity_blank, blank_classes, capacity,
          orientation_left, orientation_right
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          toExam, toShift, room.room_no, room.class_section_id || null, room.layout_type,
          room.rows_left || 0, room.rows_right || 0, room.rows_single || 0, room.students_per_bench || 0,
          room.capacity_blank || 0, blankJson, room.capacity || 0,
          room.orientation_left || 'horizontal', room.orientation_right || 'horizontal'
        ]
      );
      idMap[room.id] = result.insertId;
    }

    // Copy room details (class-section targets) from source to target
    const [sourceDetails] = await conn.query(
      'SELECT * FROM exam_room_details WHERE exam_id = ? AND shift_id = ?',
      [fromExam, fromShift]
    );
    for (const d of sourceDetails) {
      const newRoomId = idMap[d.room_id];
      if (!newRoomId) continue;
      await conn.query(
        `INSERT INTO exam_room_details (exam_id, shift_id, class_section_id, room_id, student_count)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE student_count = VALUES(student_count)`,
        [toExam, toShift, d.class_section_id, newRoomId, d.student_count]
      );
    }

    await conn.commit();
    res.json({ message: `${sourceRooms.length} room(s) transferred successfully.`, transferred: sourceRooms.length });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// --- Exam Room Allocations API ---
router.get('/exam-room-allocations', async (req, res, next) => {
  try {
    const { room_id } = req.query;
    if (!room_id) return res.status(400).json({ error: 'room_id required' });

    const [rows] = await db.query(
      'SELECT allocations FROM exam_room_allocations WHERE room_id = ?',
      [room_id]
    );
    if (rows.length === 0) return res.json({});
    
    const allocations = typeof rows[0].allocations === 'string' 
      ? JSON.parse(rows[0].allocations) 
      : rows[0].allocations;
      
    res.json(allocations || {});
  } catch (err) {
    next(err);
  }
});

router.post('/exam-room-allocations', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { room_id, allocations } = req.body;
  if (!room_id) return res.status(400).json({ error: 'room_id required' });

  try {
    const allocationJson = JSON.stringify(allocations || {});
    await db.query(
      `INSERT INTO exam_room_allocations (room_id, allocations) 
       VALUES (?, ?) 
       ON DUPLICATE KEY UPDATE allocations = ?`,
      [room_id, allocationJson, allocationJson]
    );
    res.json({ message: 'Allocations saved successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/exam-rooms-full', async (req, res, next) => {
  const { exam_id, shift_id } = req.query;
  if (!exam_id || !shift_id) return res.status(400).json({ error: 'Missing parameters' });

  try {
    const [rooms] = await db.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [exam_id, shift_id]
    );
    
    if (rooms.length === 0) return res.json([]);
    
    const roomIds = rooms.map(r => r.id);
    const [allocRows] = await db.query(
      'SELECT room_id, allocations FROM exam_room_allocations WHERE room_id IN (?)',
      [roomIds]
    );
    
    const allocMap = {};
    allocRows.forEach(r => {
      const parsed = typeof r.allocations === 'string' ? JSON.parse(r.allocations) : (r.allocations || {});
      allocMap[r.room_id] = Object.values(parsed).filter(seat => seat.student_id).length;
    });

    const fullRooms = rooms.map(r => ({
      ...r,
      blank_classes: typeof r.blank_classes === 'string' ? JSON.parse(r.blank_classes) : (r.blank_classes || []),
      allocation_count: allocMap[r.id] || 0
    }));
    res.json(fullRooms);
  } catch (err) {
    next(err);
  }
});

router.get('/exam-allocated-students', async (req, res, next) => {
  const { exam_id, shift_id } = req.query;
  try {
    const [rooms] = await db.query(
      'SELECT id FROM exam_rooms WHERE exam_id = ? AND shift_id = ?',
      [exam_id, shift_id]
    );
    if (rooms.length === 0) return res.json([]);
    
    const roomIds = rooms.map(r => r.id);
    const [allocRows] = await db.query(
      'SELECT allocations FROM exam_room_allocations WHERE room_id IN (?)',
      [roomIds]
    );
    
    const studentIds = new Set();
    allocRows.forEach(r => {
      const parsed = typeof r.allocations === 'string' ? JSON.parse(r.allocations) : (r.allocations || {});
      Object.values(parsed).forEach(seat => {
        if (seat.student_id) studentIds.add(seat.student_id.toString());
      });
    });
    
    res.json(Array.from(studentIds));
  } catch (err) {
    next(err);
  }
});

// --- Exam Shift Plans API ---
router.get('/shift-plans', async (req, res, next) => {
  const { exam_id } = req.query;
  if (!exam_id) return res.status(400).json({ error: 'exam_id required' });

  try {
    const [rows] = await db.query('SELECT shift_id, class_ids FROM exam_shift_plans WHERE exam_id = ?', [exam_id]);
    const plans = rows.map(r => ({
      shift_id: r.shift_id,
      class_ids: typeof r.class_ids === 'string' ? JSON.parse(r.class_ids) : (r.class_ids || [])
    }));
    res.json(plans);
  } catch (err) {
    next(err);
  }
});

router.post('/shift-plans', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { exam_id, plans } = req.body;
  if (!exam_id || !Array.isArray(plans)) return res.status(400).json({ error: 'Invalid data' });

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query('DELETE FROM exam_shift_plans WHERE exam_id = ?', [exam_id]);
    
    for (const plan of plans) {
      if (plan.shift_id && plan.class_ids && plan.class_ids.length > 0) {
        await connection.query(
          'INSERT INTO exam_shift_plans (exam_id, shift_id, class_ids) VALUES (?, ?, ?)',
          [exam_id, plan.shift_id, JSON.stringify(plan.class_ids)]
        );
      }
    }
    await connection.commit();
    res.json({ message: 'Shift plans saved successfully' });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
});

// --- Re-Exam Rooms API ---
router.get('/re-exam-rooms', async (req, res, next) => {
  const { exam_id, re_exam_id, shift_id } = req.query;
  if (!exam_id || !re_exam_id || !shift_id) return res.status(400).json({ error: 'Missing required parameters' });

  try {
    const [rows] = await db.query(
      'SELECT * FROM re_exam_rooms WHERE exam_id = ? AND re_exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [exam_id, re_exam_id, shift_id]
    );
    const rooms = rows.map(r => ({
      ...r,
      blank_classes: typeof r.blank_classes === 'string' ? JSON.parse(r.blank_classes) : (r.blank_classes || [])
    }));
    res.json(rooms);
  } catch (err) {
    next(err);
  }
});

router.post('/re-exam-rooms', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { 
    exam_id, re_exam_id, shift_id, room_no, class_section_id, layout_type, 
    rows_left, rows_right, rows_single, students_per_bench, 
    capacity_blank, blank_classes, capacity,
    orientation_left, orientation_right
  } = req.body;

  try {
    const blankJson = JSON.stringify(blank_classes || []);
    const [result] = await db.query(
      `INSERT INTO re_exam_rooms (
        exam_id, re_exam_id, shift_id, room_no, class_section_id, layout_type,
        rows_left, rows_right, rows_single, students_per_bench,
        capacity_blank, blank_classes, capacity,
        orientation_left, orientation_right
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        exam_id, re_exam_id, shift_id, room_no, class_section_id || null, layout_type,
        rows_left || 0, rows_right || 0, rows_single || 0, students_per_bench || 0,
        capacity_blank || 0, blankJson, capacity || 0,
        orientation_left || 'horizontal', orientation_right || 'horizontal'
      ]
    );
    res.json({ id: result.insertId, message: 'Re-Exam Room added successfully' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'A room with this number already exists.' });
    next(err);
  }
});

router.put('/re-exam-rooms/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { 
    room_no, class_section_id, layout_type, 
    rows_left, rows_right, rows_single, students_per_bench, 
    capacity_blank, blank_classes, capacity,
    orientation_left, orientation_right
  } = req.body;

  try {
    const blankJson = JSON.stringify(blank_classes || []);
    await db.query(
      `UPDATE re_exam_rooms SET 
        room_no = ?, class_section_id = ?, layout_type = ?,
        rows_left = ?, rows_right = ?, rows_single = ?, students_per_bench = ?,
        capacity_blank = ?, blank_classes = ?, capacity = ?,
        orientation_left = ?, orientation_right = ?
       WHERE id = ?`,
      [
        room_no, class_section_id || null, layout_type,
        rows_left || 0, rows_right || 0, rows_single || 0, students_per_bench || 0,
        capacity_blank || 0, blankJson, capacity || 0,
        orientation_left || 'horizontal', orientation_right || 'horizontal',
        req.params.id
      ]
    );
    res.json({ message: 'Re-Exam Room updated successfully' });
  } catch (err) {
    next(err);
  }
});

router.delete('/re-exam-rooms/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    await db.query('DELETE FROM re_exam_rooms WHERE id = ?', [req.params.id]);
    res.json({ message: 'Re-Exam Room deleted successfully' });
  } catch (err) {
    next(err);
  }
});

// --- Re-Exam Room Allocations API ---
router.get('/re-exam-room-allocations', async (req, res, next) => {
  try {
    const { room_id } = req.query;
    if (!room_id) return res.status(400).json({ error: 'room_id required' });

    const [rows] = await db.query(
      'SELECT allocations FROM re_exam_room_allocations WHERE room_id = ?',
      [room_id]
    );
    if (rows.length === 0) return res.json({});
    
    const allocations = typeof rows[0].allocations === 'string' 
      ? JSON.parse(rows[0].allocations) 
      : rows[0].allocations;
      
    res.json(allocations || {});
  } catch (err) {
    next(err);
  }
});

router.post('/re-exam-room-allocations', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { room_id, allocations } = req.body;
  if (!room_id) return res.status(400).json({ error: 'room_id required' });

  try {
    const allocationJson = JSON.stringify(allocations || {});
    await db.query(
      `INSERT INTO re_exam_room_allocations (room_id, allocations) 
       VALUES (?, ?) 
       ON DUPLICATE KEY UPDATE allocations = ?`,
      [room_id, allocationJson, allocationJson]
    );
    res.json({ message: 'Allocations saved successfully' });
  } catch (err) {
    next(err);
  }
});

router.get('/re-exam-rooms-full', async (req, res, next) => {
  const { exam_id, re_exam_id, shift_id } = req.query;
  if (!exam_id || !re_exam_id || !shift_id) return res.status(400).json({ error: 'Missing parameters' });

  try {
    const [rooms] = await db.query(
      'SELECT * FROM re_exam_rooms WHERE exam_id = ? AND re_exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [exam_id, re_exam_id, shift_id]
    );
    
    if (rooms.length === 0) return res.json([]);
    
    const roomIds = rooms.map(r => r.id);
    const [allocRows] = await db.query(
      'SELECT room_id, allocations FROM re_exam_room_allocations WHERE room_id IN (?)',
      [roomIds]
    );
    
    const allocMap = {};
    allocRows.forEach(r => {
      const parsed = typeof r.allocations === 'string' ? JSON.parse(r.allocations) : (r.allocations || {});
      allocMap[r.room_id] = Object.values(parsed).filter(seat => seat.student_id).length;
    });

    const fullRooms = rooms.map(r => ({
      ...r,
      blank_classes: typeof r.blank_classes === 'string' ? JSON.parse(r.blank_classes) : (r.blank_classes || []),
      allocation_count: allocMap[r.id] || 0
    }));
    res.json(fullRooms);
  } catch (err) {
    next(err);
  }
});

router.get('/re-exam-allocated-students', async (req, res, next) => {
  const { exam_id, re_exam_id, shift_id } = req.query;
  try {
    const [rooms] = await db.query(
      'SELECT id FROM re_exam_rooms WHERE exam_id = ? AND re_exam_id = ? AND shift_id = ?',
      [exam_id, re_exam_id, shift_id]
    );
    if (rooms.length === 0) return res.json([]);
    
    const roomIds = rooms.map(r => r.id);
    const [allocRows] = await db.query(
      'SELECT allocations FROM re_exam_room_allocations WHERE room_id IN (?)',
      [roomIds]
    );
    
    const studentIds = new Set();
    allocRows.forEach(r => {
      const parsed = typeof r.allocations === 'string' ? JSON.parse(r.allocations) : (r.allocations || {});
      Object.values(parsed).forEach(seat => {
        if (seat.student_id) studentIds.add(seat.student_id.toString());
      });
    });
    
    res.json(Array.from(studentIds));
  } catch (err) {
    next(err);
  }
});

router.get('/re-exam-eligible-students', async (req, res, next) => {
  // MOCK: Until mark ledger is implemented, return all active students as eligible
  try {
    const [rows] = await db.query(
      "SELECT id, class_id, section_id, first_name, last_name FROM students WHERE status != 'left' OR status IS NULL"
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/exam-eligible-students', async (req, res, next) => {
  // MOCK: Return all active students for the selected exam/shift until eligibility logic exists
  try {
    const [rows] = await db.query(
      "SELECT id, class_id, section_id, first_name, last_name FROM students WHERE status != 'left' OR status IS NULL"
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.get('/examiner-schedules', async (req, res, next) => {
  const { exam_id, shift_id, re_exam_id, academic_year } = req.query;
  try {
    let sql = `SELECT * FROM examiner_schedules WHERE exam_id = ? AND shift_id = ? AND academic_year = ?`;
    const params = [exam_id, shift_id, academic_year];
    if (re_exam_id && re_exam_id !== 'null' && re_exam_id !== 'undefined') { 
      sql += ` AND re_exam_id = ?`; params.push(re_exam_id); 
    } else { sql += ` AND re_exam_id IS NULL`; }
    sql += ` ORDER BY exam_date`;
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/examiner-schedules', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { exam_id, shift_id, re_exam_id, rows, academic_year } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let delSql = `DELETE FROM examiner_schedules WHERE exam_id = ? AND shift_id = ? AND academic_year = ?`;
    const delParams = [exam_id, shift_id, academic_year];
    if (re_exam_id && re_exam_id !== 'null') { delSql += ` AND re_exam_id = ?`; delParams.push(re_exam_id); }
    else { delSql += ` AND re_exam_id IS NULL`; }
    await conn.query(delSql, delParams);
    
    const toInsert = Array.isArray(rows) ? rows.filter(r => r.teacher_name && r.teacher_name.trim()) : [];
    if (toInsert.length > 0) {
      const values = toInsert.map(r => [exam_id, (re_exam_id && re_exam_id !== 'null') ? re_exam_id : null, shift_id, r.exam_date, r.room_id, r.teacher_name.trim(), academic_year]);
      await conn.query(`INSERT INTO examiner_schedules (exam_id, re_exam_id, shift_id, exam_date, room_id, teacher_name, academic_year) VALUES ?`, [values]);
    }
    await conn.commit();
    res.json({ message: 'Saved successfully', saved: toInsert.length });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// --- Room Details API ---
router.get('/room-details', async (req, res, next) => {
  const { exam_id, shift_id } = req.query;
  if (!exam_id || !shift_id) return res.status(400).json({ error: 'exam_id and shift_id required' });

  try {
    const [rows] = await db.query(
      'SELECT * FROM exam_room_details WHERE exam_id = ? AND shift_id = ?',
      [exam_id, shift_id]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/room-details', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { exam_id, shift_id, details } = req.body;
  if (!exam_id || !shift_id || !Array.isArray(details)) return res.status(400).json({ error: 'Invalid data' });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const d of details) {
      await conn.query(
        `INSERT INTO exam_room_details (exam_id, shift_id, class_section_id, room_id, student_count) 
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE student_count = ?`,
        [exam_id, shift_id, d.class_section_id, d.room_id, d.student_count, d.student_count]
      );
    }
    await conn.commit();
    res.json({ message: 'Room details saved successfully' });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

router.get('/shift-class-sections', async (req, res, next) => {
  const { exam_id, shift_id } = req.query;
  if (!exam_id || !shift_id) return res.status(400).json({ error: 'exam_id and shift_id required' });

  try {
    const [shiftRows] = await db.query(
      'SELECT class_ids FROM exam_shift_plans WHERE exam_id = ? AND shift_id = ?',
      [exam_id, shift_id]
    );
    if (shiftRows.length === 0 || !shiftRows[0].class_ids) return res.json([]);

    let classIds = typeof shiftRows[0].class_ids === 'string' ? JSON.parse(shiftRows[0].class_ids) : shiftRows[0].class_ids;
    classIds = Array.isArray(classIds)
      ? classIds.map(id => parseInt(id, 10)).filter(id => !Number.isNaN(id))
      : [];
    if (classIds.length === 0) return res.json([]);

    const [studentRows] = await db.query(
      `SELECT st.class_id, st.section_id,
              c.name as class_name,
              COALESCE(s.name, '') as section_name,
              COUNT(*) as total_students
       FROM students st
       JOIN classes c ON st.class_id = c.id
       LEFT JOIN sections s ON st.section_id = s.id
       WHERE st.class_id IN (?)
         AND (st.status != 'left' OR st.status IS NULL)
       GROUP BY st.class_id, st.section_id
       ORDER BY c.name ASC, section_name ASC`,
      [classIds]
    );

    const results = [];
    const classesWithRows = new Set();

    for (const row of studentRows) {
      classesWithRows.add(row.class_id);
      results.push({
        class_section_id: (row.class_id * 10000) + (row.section_id || 0),
        class_id: row.class_id,
        class_name: row.class_name,
        section_id: row.section_id,
        section_name: row.section_name,
        total_students: row.total_students
      });
    }

    const missingClassIds = classIds.filter(id => !classesWithRows.has(id));
    if (missingClassIds.length > 0) {
      const [classRows] = await db.query(
        `SELECT id as class_id, name as class_name
         FROM classes
         WHERE id IN (?)
         ORDER BY name ASC`,
        [missingClassIds]
      );
      for (const cls of classRows) {
        results.push({
          class_section_id: cls.class_id * 10000,
          class_id: cls.class_id,
          class_name: cls.class_name,
          section_id: null,
          section_name: '',
          total_students: 0
        });
      }
    }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// --- Auto-assign students based on Room Details or Shift Plans with strategies ---
router.post('/auto-assign', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { exam_id, shift_id, strategy = 'interleaved' } = req.body;
  if (!exam_id || !shift_id) {
    return res.status(400).json({ error: 'exam_id and shift_id are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Fetch all non-blank rooms for this exam and shift
    const [rooms] = await conn.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [exam_id, shift_id]
    );

    const validRooms = rooms.filter(r => {
      const type = (r.layout_type || '').toLowerCase().trim();
      return type !== 'blank' && type !== 'blank room';
    });

    if (validRooms.length === 0) {
      throw new Error('No configurable bench layout rooms found for this exam and shift.');
    }

    const roomIds = validRooms.map(r => r.id);

    // 2. Fetch room details (class-section student targets) for these rooms
    const [roomDetails] = await conn.query(
      'SELECT * FROM exam_room_details WHERE exam_id = ? AND shift_id = ? AND room_id IN (?)',
      [exam_id, shift_id, roomIds]
    );

    // Check shift plan for classes if room details are not filled
    const [shiftPlanRows] = await conn.query(
      'SELECT class_ids FROM exam_shift_plans WHERE exam_id = ? AND shift_id = ?',
      [exam_id, shift_id]
    );
    let shiftClassIds = [];
    if (shiftPlanRows.length > 0 && shiftPlanRows[0].class_ids) {
      try {
        const raw = typeof shiftPlanRows[0].class_ids === 'string'
          ? JSON.parse(shiftPlanRows[0].class_ids)
          : shiftPlanRows[0].class_ids;
        if (Array.isArray(raw)) {
          shiftClassIds = raw.map(id => parseInt(id, 10)).filter(id => !isNaN(id));
        }
      } catch (e) {
        // Ignored parse error
      }
    }

    // 3. Fetch all active students (enforce parenthesis around status check)
    let studentQuery = "SELECT id, class_id, section_id, roll_no, first_name, last_name, symbol_no FROM students WHERE (status != 'left' OR status IS NULL)";
    let studentParams = [];
    if (shiftClassIds.length > 0) {
      studentQuery += " AND class_id IN (?)";
      studentParams.push(shiftClassIds);
    }
    const [students] = await conn.query(studentQuery, studentParams);

    // Group students by class_section_id
    const studentsByCS = {};
    students.forEach(s => {
      const csId = (s.class_id * 10000) + (s.section_id ? parseInt(s.section_id, 10) : 0);
      if (!studentsByCS[csId]) {
        studentsByCS[csId] = [];
      }
      studentsByCS[csId].push(s);
    });

    // Natural sort key for roll numbers
    const naturalSortKey = (val) => {
      if (val === null || val === undefined || val === '') return 0;
      const num = parseInt(val, 10);
      return isNaN(num) ? val : num;
    };

    // Sort students by strategy
    Object.keys(studentsByCS).forEach(csId => {
      if (strategy === 'random') {
        // Fisher-Yates shuffle
        for (let i = studentsByCS[csId].length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [studentsByCS[csId][i], studentsByCS[csId][j]] = [studentsByCS[csId][j], studentsByCS[csId][i]];
        }
      } else {
        // Sequential / Interleaved sorts by roll_no naturally
        studentsByCS[csId].sort((a, b) => {
          const keyA = naturalSortKey(a.roll_no);
          const keyB = naturalSortKey(b.roll_no);
          if (typeof keyA === 'number' && typeof keyB === 'number') {
            return keyA - keyB;
          }
          return String(keyA).localeCompare(String(keyB));
        });
      }
    });

    // 4. Assign room by room
    const assignedStudentIds = new Set();

    // Clear existing allocations for these rooms
    await conn.query(
      'DELETE FROM exam_room_allocations WHERE room_id IN (?)',
      [roomIds]
    );

    for (const room of validRooms) {
      const slotsCount = room.students_per_bench || 3;
      const seatKeys = [];

      // Interleaved seat keys generator
      if (room.layout_type === 'Single Side') {
        for (let i = 1; i <= (room.rows_single || 0); i++) {
          for (let slot = 0; slot < slotsCount; slot++) {
            seatKeys.push(`single-${i}-${slot}`);
          }
        }
      } else {
        const maxRows = Math.max(room.rows_left || 0, room.rows_right || 0);
        const rightOffset = room.rows_left || 0;
        for (let i = 1; i <= maxRows; i++) {
          if (i <= (room.rows_left || 0)) {
            for (let slot = 0; slot < slotsCount; slot++) {
              seatKeys.push(`left-${i}-${slot}`);
            }
          }
          if (i <= (room.rows_right || 0)) {
            for (let slot = 0; slot < slotsCount; slot++) {
              seatKeys.push(`right-${rightOffset + i}-${slot}`);
            }
          }
        }
      }

      if (seatKeys.length === 0) continue;

      const details = roomDetails.filter(d => d.room_id === room.id && d.student_count > 0);
      const allocations = {};

      if (details.length > 0) {
        // Follow Room Details targets
        const activeCSList = details.map(d => ({
          csId: parseInt(d.class_section_id, 10),
          target: parseInt(d.student_count, 10),
          assigned: 0
        }));

        if (strategy === 'interleaved') {
          // Interleaved round-robin across class sections for anti-cheating
          let poolIndex = 0;
          for (const seatKey of seatKeys) {
            const availablePools = activeCSList.filter(item => {
              const pool = (studentsByCS[item.csId] || []).filter(s => !assignedStudentIds.has(s.id));
              return item.assigned < item.target && pool.length > 0;
            });
            if (availablePools.length === 0) break;

            poolIndex = poolIndex % availablePools.length;
            const chosenPoolMeta = availablePools[poolIndex];
            const candidateList = (studentsByCS[chosenPoolMeta.csId] || []).filter(s => !assignedStudentIds.has(s.id));
            const student = candidateList[0];

            if (student) {
              const classVal = `${student.class_id}_${student.section_id || ''}`;
              allocations[seatKey] = {
                class_id: classVal,
                student_id: student.id.toString()
              };
              assignedStudentIds.add(student.id);
              chosenPoolMeta.assigned += 1;
              poolIndex++;
            }
          }
        } else {
          // Sequential or Shuffled block allocation
          let seatIdx = 0;
          for (const d of details) {
            const pool = (studentsByCS[parseInt(d.class_section_id, 10)] || []).filter(s => !assignedStudentIds.has(s.id));
            const countToAssign = Math.min(parseInt(d.student_count, 10), pool.length);
            for (let i = 0; i < countToAssign; i++) {
              if (seatIdx >= seatKeys.length) break;
              const student = pool[i];
              const seatKey = seatKeys[seatIdx++];
              const classVal = `${student.class_id}_${student.section_id || ''}`;
              allocations[seatKey] = {
                class_id: classVal,
                student_id: student.id.toString()
              };
              assignedStudentIds.add(student.id);
            }
          }
        }
      } else {
        // No room details: Distribute from available classes for the shift
        const allAvailableCS = Object.keys(studentsByCS).filter(csId => {
          return (studentsByCS[csId] || []).some(s => !assignedStudentIds.has(s.id));
        });

        let csIdx = 0;
        for (const seatKey of seatKeys) {
          const eligibleCS = allAvailableCS.filter(csId => {
            return (studentsByCS[csId] || []).some(s => !assignedStudentIds.has(s.id));
          });
          if (eligibleCS.length === 0) break;

          csIdx = csIdx % eligibleCS.length;
          const chosenCS = eligibleCS[csIdx];
          const student = (studentsByCS[chosenCS] || []).find(s => !assignedStudentIds.has(s.id));

          if (student) {
            const classVal = `${student.class_id}_${student.section_id || ''}`;
            allocations[seatKey] = {
              class_id: classVal,
              student_id: student.id.toString()
            };
            assignedStudentIds.add(student.id);
            if (strategy === 'interleaved') csIdx++;
          }
        }
      }

      // Save allocations using portable ON DUPLICATE KEY UPDATE
      if (Object.keys(allocations).length > 0) {
        const allocationJson = JSON.stringify(allocations);
        await conn.query(
          `INSERT INTO exam_room_allocations (room_id, allocations) 
           VALUES (?, ?) 
           ON DUPLICATE KEY UPDATE allocations = ?`,
          [room.id, allocationJson, allocationJson]
        );
      }
    }

    await conn.commit();
    res.json({
      message: `Successfully allocated ${assignedStudentIds.size} students across ${validRooms.length} rooms using ${strategy} strategy.`,
      allocatedCount: assignedStudentIds.size,
      roomsCount: validRooms.length
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

// --- Transfer Seat Plan (copy student allocations) ---
router.post('/transfer-seat-plan', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const { from_exam_id, from_shift_id, to_exam_id, to_shift_id } = req.body;
  if (!from_exam_id || !from_shift_id || !to_exam_id || !to_shift_id) {
    return res.status(400).json({ error: 'from_exam_id, from_shift_id, to_exam_id, to_shift_id are required' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Fetch source rooms
    const [sourceRooms] = await conn.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [from_exam_id, from_shift_id]
    );
    if (sourceRooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'No rooms found in the source exam/shift. Please set up rooms first.' });
    }

    // 2. Fetch target rooms
    const [targetRooms] = await conn.query(
      'SELECT * FROM exam_rooms WHERE exam_id = ? AND shift_id = ? ORDER BY id ASC',
      [to_exam_id, to_shift_id]
    );
    if (targetRooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'No rooms found in the target exam/shift. Please set up rooms first.' });
    }

    // 3. Fetch source allocations
    const sourceRoomIds = sourceRooms.map(r => r.id);
    const [sourceAllocRows] = await conn.query(
      'SELECT room_id, allocations FROM exam_room_allocations WHERE room_id IN (?)',
      [sourceRoomIds]
    );
    if (sourceAllocRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ error: 'No student allocations found in the source exam/shift.' });
    }

    // Build source allocations map: room_id → parsed allocations
    const sourceAllocMap = {};
    sourceAllocRows.forEach(r => {
      sourceAllocMap[r.room_id] = typeof r.allocations === 'string'
        ? JSON.parse(r.allocations)
        : (r.allocations || {});
    });

    // Build target room lookup by room_no (case-insensitive)
    const targetRoomByNo = {};
    targetRooms.forEach(r => {
      targetRoomByNo[r.room_no.toLowerCase().trim()] = r;
    });

    // 4. Transfer allocations room-by-room (match by room_no)
    let transferredRooms = 0;
    let transferredStudents = 0;
    const skipped = [];

    for (const srcRoom of sourceRooms) {
      const alloc = sourceAllocMap[srcRoom.id];
      if (!alloc || Object.keys(alloc).length === 0) continue;

      const targetRoom = targetRoomByNo[srcRoom.room_no.toLowerCase().trim()];
      if (!targetRoom) {
        skipped.push(srcRoom.room_no);
        continue;
      }

      const allocJson = JSON.stringify(alloc);
      await conn.query(
        `INSERT INTO exam_room_allocations (room_id, allocations)
         VALUES (?, ?)
         ON DUPLICATE KEY UPDATE allocations = VALUES(allocations)`,
        [targetRoom.id, allocJson]
      );

      transferredRooms++;
      transferredStudents += Object.values(alloc).filter(s => s.student_id).length;
    }

    await conn.commit();
    res.json({
      message: `Seat plan transferred: ${transferredStudents} students across ${transferredRooms} room(s).`,
      transferred_rooms: transferredRooms,
      transferred_students: transferredStudents,
      skipped_rooms: skipped
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
});

module.exports = router;
