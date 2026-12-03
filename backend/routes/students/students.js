const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const { getNextRegistrationNumber } = require('../../utils/registrationNumber');

// ── Ensure uploads directory exists ──────────────────────────────────────────
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'students');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// ── Configure multer storage ──────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype) && ALLOWED_IMAGE_EXTS.includes(ext)) {
      return cb(null, true);
    }
    return cb(new Error('Only valid image files (.jpg, .jpeg, .png, .webp) under 5MB are allowed'));
  }
});

const cpUpload = upload.fields([
  { name: 'photo', maxCount: 1 },
  { name: 'signature', maxCount: 1 },
  { name: 'guardian_photo', maxCount: 1 }
]);

// ── Validation Schemas ────────────────────────────────────────────────────────
const getStudentsQuerySchema = z.object({
  academic_year: z.string().optional(),
  academic_year_id: z.union([z.number(), z.string().transform(Number)]).optional(),
  status: z.string().optional(),
  class_id: z.union([z.number(), z.string().transform(Number)]).optional(),
  section_id: z.union([z.number(), z.string().transform(Number)]).optional()
});

const nextRollNoQuerySchema = z.object({
  classId: z.union([z.number(), z.string().transform(Number)]),
  sectionId: z.union([z.number(), z.string().transform(Number)])
});

const bulkUpdateSchema = z.object({
  students: z.array(z.record(z.any())).min(1, 'No students provided for bulk update')
});

const rearrangeRollQuerySchema = z.object({
  classId: z.union([z.number(), z.string().transform(Number)]),
  mode: z.enum(['classWise', 'classSectionWise'])
});

const bulkSymbolSchema = z.object({
  students: z.array(z.object({
    id: z.union([z.number(), z.string().transform(Number)]),
    symbol_no: z.union([z.string(), z.number()]).optional().nullable()
  })).min(1, 'Expected an array of students')
});

// ── Helper Functions ──────────────────────────────────────────────────────────
const hasSiblingStudentIdColumn = async (connection) => {
  const [rows] = await connection.query("SHOW COLUMNS FROM student_siblings LIKE 'sibling_student_id'");
  return rows.length > 0;
};

// Guard helper: checks if an academic year is active and not closed
const isYearModifiable = async (academicYearNameOrStudentId) => {
  try {
    let yearName = academicYearNameOrStudentId;
    // Treat numeric values (or numeric strings) as student IDs — look up their academic_year
    const asNum = Number(academicYearNameOrStudentId);
    if (Number.isInteger(asNum) && asNum > 0) {
      const [[stu]] = await db.query('SELECT academic_year FROM students WHERE id = ?', [asNum]);
      yearName = stu?.academic_year;
    }
    if (!yearName) return true;
    const [[yearRow]] = await db.query('SELECT is_active, is_closed FROM academic_years WHERE year_name = ?', [yearName]);
    if (yearRow && (yearRow.is_closed === 1 || yearRow.is_active === 0)) {
      return false;
    }
    return true;
  } catch (_) {
    return true;
  }
};

// 1. GET /api/students - List all active students
router.get('/', requireRole('admin', 'coordinator', 'accountant', 'teacher'), validate(getStudentsQuerySchema, 'query'), async (req, res, next) => {
  try {
    let requestedYear = null;
    if (req.query.academic_year) {
      requestedYear = req.query.academic_year;
    } else if (req.query.academic_year_id) {
      const [[yr]] = await db.query('SELECT year_name FROM academic_years WHERE id = ?', [req.query.academic_year_id]);
      if (yr) requestedYear = yr.year_name;
    }

    const [[activeYearRow]] = await db.query('SELECT year_name FROM academic_years WHERE is_active = 1 LIMIT 1');
    const activeYear = activeYearRow?.year_name || null;
    const isHistoricalView = requestedYear && activeYear && requestedYear !== activeYear;

    let query;
    const queryParams = [];

    if (isHistoricalView) {
      query = `
        SELECT s.*,
          syh.class_id       AS hist_class_id,
          syh.class_name     AS class_name,
          syh.section_id     AS hist_section_id,
          syh.roll_no        AS hist_roll_no,
          sec.name           AS section_name,
          ?                  AS academic_year
        FROM students s
        INNER JOIN student_year_history syh ON syh.student_id = s.id AND syh.academic_year = ?
        LEFT JOIN sections sec ON sec.id = syh.section_id
        WHERE 1=1
      `;
      queryParams.push(requestedYear, requestedYear);
    } else {
      query = `
        SELECT s.*, c.name as class_name, c.academic_year_id, a.year_name as academic_year_name, sec.name as section_name,
          (
            SELECT GROUP_CONCAT(DISTINCT sib.name SEPARATOR ', ')
            FROM student_siblings sib
            WHERE sib.student_id = s.id
          ) AS sibling_names,
          (
            SELECT GROUP_CONCAT(DISTINCT IFNULL(sib.class_sec, '') SEPARATOR ', ')
            FROM student_siblings sib
            WHERE sib.student_id = s.id
          ) AS sibling_classes
        FROM students s
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN academic_years a ON c.academic_year_id = a.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE 1=1
      `;
      if (requestedYear) {
        query += ` AND s.academic_year = ?`;
        queryParams.push(requestedYear);
      }
    }

    if (isHistoricalView) {
      if (req.query.status === 'left_all') {
        query += ` AND s.status IN ('left', 'passout', 'dropout', 'suspended', 'withdrawn', 'transferred')`;
      } else if (req.query.status === 'all') {
        // no filter
      } else {
        query += ` AND s.status NOT IN ('left', 'dropout', 'suspended', 'withdrawn', 'transferred')`;
      }
    } else {
      if (req.query.status === 'left_all') {
        query += ` AND s.status IN ('left', 'passout', 'dropout', 'suspended', 'withdrawn', 'transferred')`;
      } else if (req.query.status === 'sibling_list') {
        query += ` AND (
          s.id IN (SELECT DISTINCT student_id FROM student_siblings WHERE name IS NOT NULL AND name != '')
          OR s.id IN (SELECT DISTINCT sibling_student_id FROM student_siblings WHERE sibling_student_id IS NOT NULL)
          OR EXISTS (
            SELECT 1 FROM students s2 
            WHERE s2.id != s.id 
              AND (
                (s.father_contact IS NOT NULL AND s.father_contact != '' AND s.father_contact = s2.father_contact)
                OR (s.mother_contact IS NOT NULL AND s.mother_contact != '' AND s.mother_contact = s2.mother_contact)
              )
          )
        )`;
      } else if (req.query.status === 'all') {
        // no status filter
      } else if (req.query.status === 'active') {
        query += ` AND s.status = 'active'`;
      } else if (req.query.status) {
        query += ` AND s.status = ?`;
        queryParams.push(req.query.status);
      } else {
        query += ` AND s.status NOT IN ('left', 'passout', 'dropout', 'suspended', 'withdrawn', 'transferred')`;
      }
    }

    if (req.query.class_id) {
      if (isHistoricalView) {
        query += ` AND syh.class_id = ?`;
      } else {
        query += ` AND s.class_id = ?`;
      }
      queryParams.push(req.query.class_id);
    }

    if (req.query.section_id) {
      if (isHistoricalView) {
        query += ` AND syh.section_id = ?`;
      } else {
        query += ` AND s.section_id = ?`;
      }
      queryParams.push(req.query.section_id);
    }

    query += ` ORDER BY s.id DESC`;

    const [rows] = await db.query(query, queryParams);
    res.json(rows);
  } catch (error) {
    next(error);
  }
});

// 2. GET /api/students/next-ids - Get next available System ID and Admission No
router.get('/next-ids', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const [idRows] = await db.query('SELECT MAX(id) as maxId FROM students');
    const [schoolInfoRows] = await db.query('SELECT reg_prefix, reg_start FROM school_info LIMIT 1');
    const [regRows] = await db.query('SELECT registration_no FROM students WHERE registration_no IS NOT NULL AND registration_no != ""');

    const nextSystemId = (idRows[0].maxId || 0) + 1;
    const prefix = schoolInfoRows[0]?.reg_prefix || '';
    const start = Number(schoolInfoRows[0]?.reg_start) || 1;
    const existingValues = (regRows || []).map(r => r.registration_no);
    const nextAdmissionNo = getNextRegistrationNumber({ prefix, start, existingValues });

    res.json({ nextSystemId, nextAdmissionNo });
  } catch (error) {
    next(error);
  }
});

// 3. GET /api/students/next-roll-no - Get next roll no for a specific class & section
router.get('/next-roll-no', requireRole('admin', 'coordinator'), validate(nextRollNoQuerySchema, 'query'), async (req, res, next) => {
  const { classId, sectionId } = req.query;
  try {
    const [rows] = await db.query(
      'SELECT MAX(CAST(roll_no AS UNSIGNED)) as maxRoll FROM students WHERE class_id = ? AND section_id = ? AND roll_no REGEXP "^[0-9]+$"',
      [classId, sectionId]
    );
    const nextRollNo = String((rows[0].maxRoll || 0) + 1);
    res.json({ nextRollNo });
  } catch (error) {
    next(error);
  }
});

// GET /api/students/active-pairings
router.get('/active-pairings', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  try {
    const query = `
      SELECT DISTINCT 
        (st.class_id * 10000 + IFNULL(st.section_id, 0)) as id,
        st.class_id, 
        st.section_id, 
        c.name as className,
        s.name as sectionName
      FROM students st
      JOIN classes c ON st.class_id = c.id
      LEFT JOIN sections s ON st.section_id = s.id
      WHERE st.status != 'left' OR st.status IS NULL
    `;
    const [rows] = await db.query(query);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// 4. GET /api/students/:id - Get single student details (including siblings & history)
router.get('/:id', requireRole('admin', 'coordinator', 'accountant', 'teacher'), async (req, res, next) => {
  try {
    const [studentRows] = await db.query('SELECT * FROM students WHERE id = ?', [req.params.id]);
    if (studentRows.length === 0) return res.status(404).json({ error: 'Student not found' });

    const student = studentRows[0];

    const [siblings] = await db.query(`
      SELECT ss.*,
             CASE
               WHEN ss.student_id = ? THEN ss.sibling_student_id
               ELSE ss.student_id
             END AS linked_student_id,
             linked.first_name,
             linked.last_name,
             linked.registration_no,
             linked.photo,
             linked.class_id,
             linked.section_id,
             c.name AS linked_class_name,
             sec.name AS linked_section_name
      FROM student_siblings ss
      LEFT JOIN students linked
        ON linked.id = CASE
          WHEN ss.student_id = ? THEN ss.sibling_student_id
          ELSE ss.student_id
        END
      LEFT JOIN classes c ON c.id = linked.class_id
      LEFT JOIN sections sec ON sec.id = linked.section_id
      WHERE ss.student_id = ? OR ss.sibling_student_id = ?
      ORDER BY ss.created_at ASC
    `, [student.id, student.id, student.id, student.id]);
    const [history] = await db.query('SELECT * FROM student_academic_history WHERE student_id = ?', [student.id]);

    student.siblings = siblings;
    student.academicHistory = history;

    // Convert photo paths to URLs
    student.photo_raw = student.photo;
    student.signature_raw = student.signature;
    student.guardian_photo_raw = student.guardian_photo;

    if (student.photo) student.photo = `/uploads/students/${student.photo}`;
    if (student.signature) student.signature = `/uploads/students/${student.signature}`;
    if (student.guardian_photo) student.guardian_photo = `/uploads/students/${student.guardian_photo}`;

    res.json(student);
  } catch (error) {
    next(error);
  }
});

// 5. POST /api/students - Create or Update a student
router.post('/', requireRole('admin', 'coordinator'), cpUpload, async (req, res, next) => {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const data = req.body;
    const isEdit = data.isEdit === 'true';
    const siblingStudentIdColumnExists = await hasSiblingStudentIdColumn(connection);

    let studentId = data.id ? parseInt(data.id) : null;
    const targetYear = data.academic_year || (studentId ? studentId : null);

    if (targetYear && !(await isYearModifiable(targetYear))) {
      await connection.rollback();
      return res.status(403).json({ error: 'This academic year is closed or inactive and cannot be modified.' });
    }

    // File handling
    let photo = data.photo || null;
    let signature = data.signature || null;
    let guardian_photo = data.guardian_photo || null;

    if (req.files) {
      if (req.files.photo) photo = req.files.photo[0].filename;
      if (req.files.signature) signature = req.files.signature[0].filename;
      if (req.files.guardian_photo) guardian_photo = req.files.guardian_photo[0].filename;
    }

    const coreFields = [
      'registration_no', 'first_name', 'middle_name', 'last_name',
      'first_name_nep', 'middle_name_nep', 'last_name_nep', 'gender',
      'contact_no', 'email', 'class_id', 'section_id', 'roll_no',
      'admit_date', 'dob_bs', 'dob_ad', 'religion', 'janajati_status',
      'caste', 'nationality', 'blood_group', 'mother_tongue', 'height',
      'weight', 'aim', 'physical_disability', 'birth_cert_no',
      'citizenship_no', 'national_id_no', 'enquiry_no', 'referral_code',
      'remarks', 'academic_year', 'is_new_student', 'student_type',
      'medium', 'house_name', 'house_dress', 'transport_point',
      'boarders_type', 'board_name', 'board_reg_no', 'enroll_no',
      'rfid_card_no', 'ems_id', 'ledger_pana_no', 'first_admission_class',
      'father_name', 'father_profession', 'father_contact', 'father_email', 'father_income',
      'mother_name', 'mother_profession', 'mother_contact', 'mother_email', 'mother_income',
      'family_type', 'guardian_type', 'guardian_name', 'guardian_relation',
      'guardian_profession', 'guardian_contact', 'guardian_email',
      'guardian_address', 'donor_name', 'perm_address', 'perm_province',
      'perm_district', 'perm_local_level', 'perm_ward', 'perm_street',
      'perm_house_no', 'curr_address', 'curr_province', 'curr_district',
      'curr_local_level', 'curr_ward', 'curr_street', 'curr_house_no',
      'curr_country', 'passout_class', 'passout_symbol_no', 'passout_gpa',
      'passout_grade', 'passout_remarks', 'status'
    ];

    if (isEdit && studentId) {
      const [[existingStudent]] = await connection.query(
        'SELECT academic_year, class_id, section_id, roll_no FROM students WHERE id = ?',
        [studentId]
      );

      const updateData = {};
      coreFields.forEach(f => {
        if (data[f] !== undefined) updateData[f] = data[f] === 'true' ? 1 : data[f] === 'false' ? 0 : data[f] || null;
      });

      const placementFields = ['class_id', 'section_id', 'roll_no', 'academic_year'];
      if (data.target_academic_year && existingStudent && data.target_academic_year !== existingStudent.academic_year) {
        placementFields.forEach(pf => delete updateData[pf]);
      }

      updateData.photo = photo;
      updateData.signature = signature;
      updateData.guardian_photo = guardian_photo;

      const setClauses = Object.keys(updateData).map(k => `${k} = ?`).join(', ');
      const values = Object.values(updateData);

      await connection.query(`UPDATE students SET ${setClauses} WHERE id = ?`, [...values, studentId]);
      await connection.query('DELETE FROM student_siblings WHERE student_id = ? OR sibling_student_id = ?', [studentId, studentId]);
      await connection.query('DELETE FROM student_academic_history WHERE student_id = ?', [studentId]);
    } else {
      const insertData = {};
      coreFields.forEach(f => {
        if (data[f] !== undefined) insertData[f] = data[f] === 'true' ? 1 : data[f] === 'false' ? 0 : data[f] || null;
      });
      insertData.photo = photo;
      insertData.signature = signature;
      insertData.guardian_photo = guardian_photo;

      const cols = Object.keys(insertData);
      const values = Object.values(insertData);
      const placeholders = cols.map(() => '?').join(', ');

      const [result] = await connection.query(`INSERT INTO students (${cols.join(', ')}) VALUES (${placeholders})`, values);
      studentId = result.insertId;
    }

    // Insert Siblings
    if (data.siblings) {
      const siblings = JSON.parse(data.siblings);

      const [[currStudent]] = await connection.query(`
        SELECT s.id, CONCAT(s.first_name, ' ', IFNULL(s.last_name, '')) AS name,
               CONCAT(IFNULL(c.name,''), IF(sec.name IS NOT NULL AND sec.name != '', CONCAT('-', sec.name), '')) AS class_sec
        FROM students s
        LEFT JOIN classes c ON s.class_id = c.id
        LEFT JOIN sections sec ON s.section_id = sec.id
        WHERE s.id = ?
      `, [studentId]);

      for (const sib of siblings) {
        if (sib.name) {
          const sibId = sib.sibling_student_id || sib.sibling_id || null;
          const insertColumns = ['student_id', 'class_sec', 'name', 'relation', 'remarks'];
          const insertValues = [studentId, sib.class_sec || '', sib.name, sib.relation || 'Sibling', sib.remarks || ''];

          if (siblingStudentIdColumnExists) {
            insertColumns.splice(1, 0, 'sibling_student_id');
            insertValues.splice(1, 0, sibId);
          }

          const columnSql = insertColumns.join(', ');
          const placeholderSql = insertColumns.map(() => '?').join(', ');
          await connection.query(
            `INSERT INTO student_siblings (${columnSql}) VALUES (${placeholderSql})`,
            insertValues
          );

          // Bidirectional linking
          if (sibId && currStudent) {
            const revQuery = siblingStudentIdColumnExists
              ? 'SELECT id FROM student_siblings WHERE student_id = ? AND (sibling_student_id = ? OR name = ?)'
              : 'SELECT id FROM student_siblings WHERE student_id = ? AND name = ?';
            const revParams = siblingStudentIdColumnExists
              ? [sibId, studentId, currStudent.name]
              : [sibId, currStudent.name];
            const [existingRev] = await connection.query(revQuery, revParams);

            if (existingRev.length === 0) {
              const reverseColumns = ['student_id', 'class_sec', 'name', 'relation', 'remarks'];
              const reverseValues = [sibId, currStudent.class_sec || '', currStudent.name, sib.relation || 'Sibling', sib.remarks || ''];
              if (siblingStudentIdColumnExists) {
                reverseColumns.splice(1, 0, 'sibling_student_id');
                reverseValues.splice(1, 0, studentId);
              }
              await connection.query(
                `INSERT INTO student_siblings (${reverseColumns.join(', ')}) VALUES (${reverseColumns.map(() => '?').join(', ')})`,
                reverseValues
              );
            } else if (siblingStudentIdColumnExists) {
              await connection.query(
                'UPDATE student_siblings SET sibling_student_id = ? WHERE id = ?',
                [studentId, existingRev[0].id]
              );
            }
          }
        }
      }
    }

    // Insert Academic History
    if (data.academicHistory) {
      const history = JSON.parse(data.academicHistory);
      for (const hist of history) {
        if (hist.class_name) {
          await connection.query(
            'INSERT INTO student_academic_history (student_id, class_name, level, university, exam, passout_year, symbol_no, marks_obtained, percentage, division, gpa, school_college) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [studentId, hist.class_name, hist.level, hist.university, hist.exam, hist.passout_year, hist.symbol_no, hist.marks_obtained, hist.percentage, hist.division, hist.gpa, hist.school_college]
          );
        }
      }
    }

    await connection.commit();
    res.json({ success: true, id: studentId });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

// 6. PUT /api/students/bulk - Bulk update multiple students
router.put('/bulk', requireRole('admin', 'coordinator'), validate(bulkUpdateSchema), async (req, res, next) => {
  const { students: updatesArr } = req.body;
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const allowedFields = [
      'board_reg_no', 'first_name', 'middle_name', 'last_name', 'gender', 'roll_no',
      'section_id', 'dob_bs', 'dob_ad', 'father_name', 'father_contact', 'mother_name',
      'mother_contact', 'perm_address', 'medium', 'house_name', 'weight', 'height',
      'aim', 'caste', 'physical_disability', 'blood_group', 'is_new_student',
      'student_type', 'ledger_pana_no', 'citizenship_no', 'rfid_card_no', 'ems_id',
      'status', 'class_id', 'registration_no'
    ];
    for (const student of updatesArr) {
      const { id, ...fields } = student;
      if (!id) continue;
      const updateData = {};
      allowedFields.forEach(f => {
        if (fields[f] !== undefined) {
          updateData[f] = fields[f] === true || fields[f] === 'true' ? 1
            : fields[f] === false || fields[f] === 'false' ? 0
              : fields[f] === '' ? null : fields[f];
        }
      });
      if (Object.keys(updateData).length === 0) continue;
      const setClauses = Object.keys(updateData).map(k => `${k} = ?`).join(', ');
      await connection.query(`UPDATE students SET ${setClauses} WHERE id = ?`, [...Object.values(updateData), id]);
    }
    await connection.commit();
    res.json({ success: true, updated: updatesArr.length });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

// 7. PUT /api/students/:id - Update single student from Update Student page
router.put('/:id', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const studentId = req.params.id;
  const fields = req.body;
  try {
    if (!studentId) return res.status(400).json({ error: 'Student ID required' });
    if (!(await isYearModifiable(studentId))) {
      return res.status(403).json({ error: 'This academic year is closed or inactive and cannot be modified.' });
    }
    const allowedFields = [
      'board_reg_no', 'first_name', 'middle_name', 'last_name', 'gender', 'roll_no',
      'section_id', 'dob_bs', 'dob_ad', 'father_name', 'father_contact', 'mother_name',
      'mother_contact', 'perm_address', 'medium', 'house_name', 'weight', 'height',
      'aim', 'caste', 'physical_disability', 'blood_group', 'is_new_student',
      'student_type', 'ledger_pana_no', 'citizenship_no', 'rfid_card_no', 'ems_id',
      'status', 'class_id', 'registration_no', 'passout_class', 'passout_symbol_no',
      'passout_gpa', 'passout_grade', 'passout_remarks', 'left_date', 'left_reason'
    ];
    const updateData = {};
    allowedFields.forEach(f => {
      if (fields[f] !== undefined) {
        updateData[f] = fields[f] === true || fields[f] === 'true' ? 1
          : fields[f] === false || fields[f] === 'false' ? 0
            : fields[f] === '' ? null : fields[f];
      }
    });
    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({ error: 'No valid fields to update' });
    }

    const [[existingStudent]] = await db.query(
      'SELECT academic_year, class_id, section_id, roll_no FROM students WHERE id = ?',
      [studentId]
    );

    if (fields.target_academic_year && existingStudent && fields.target_academic_year !== existingStudent.academic_year) {
      delete updateData.class_id;
      delete updateData.section_id;
      delete updateData.roll_no;
      delete updateData.academic_year;
    }

    const setClauses = Object.keys(updateData).map(k => `${k} = ?`).join(', ');
    await db.query(`UPDATE students SET ${setClauses} WHERE id = ?`, [...Object.values(updateData), studentId]);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// 8. DELETE /api/students/:id
router.delete('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    if (!(await isYearModifiable(req.params.id))) {
      return res.status(403).json({ error: 'This academic year is closed or inactive and cannot be modified.' });
    }
    await db.query('DELETE FROM students WHERE id = ?', [req.params.id]);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// 9. POST /api/students/rearrange-roll - Re-arrange roll numbers
router.post('/rearrange-roll', requireRole('admin', 'coordinator'), validate(rearrangeRollQuerySchema, 'query'), async (req, res, next) => {
  const { classId, mode } = req.query;
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    if (mode === 'classWise') {
      const [students] = await connection.query(
        'SELECT id FROM students WHERE class_id = ? ORDER BY first_name ASC, middle_name ASC, last_name ASC',
        [classId]
      );
      for (let i = 0; i < students.length; i++) {
        await connection.query('UPDATE students SET roll_no = ? WHERE id = ?', [String(i + 1), students[i].id]);
      }
    } else if (mode === 'classSectionWise') {
      const [students] = await connection.query(
        'SELECT id, section_id FROM students WHERE class_id = ? ORDER BY section_id ASC, first_name ASC, middle_name ASC, last_name ASC',
        [classId]
      );

      const grouped = {};
      students.forEach(s => {
        const sec = s.section_id || 'unassigned';
        if (!grouped[sec]) grouped[sec] = [];
        grouped[sec].push(s.id);
      });

      for (const sec in grouped) {
        const secStudents = grouped[sec];
        for (let i = 0; i < secStudents.length; i++) {
          await connection.query('UPDATE students SET roll_no = ? WHERE id = ?', [String(i + 1), secStudents[i]]);
        }
      }
    }

    await connection.commit();
    res.json({ success: true });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

// 10. POST /api/students/:id/upload-photo - Upload photo for a student
router.post('/:id/upload-photo', requireRole('admin', 'coordinator'), cpUpload, async (req, res, next) => {
  const studentId = req.params.id;
  try {
    let photo = null;
    if (req.files && req.files.photo) {
      photo = req.files.photo[0].filename;
    }

    if (!photo) {
      return res.status(400).json({ error: 'No photo file provided' });
    }

    const [rows] = await db.query('SELECT photo FROM students WHERE id = ?', [studentId]);
    if (rows.length > 0 && rows[0].photo) {
      const oldPath = path.join(uploadDir, rows[0].photo);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (_) {
          // Ignore unlink errors for stale paths
        }
      }
    }

    await db.query('UPDATE students SET photo = ? WHERE id = ?', [photo, studentId]);

    const photoUrl = `/uploads/students/${photo}`;
    res.json({ success: true, photo: photoUrl });
  } catch (error) {
    next(error);
  }
});

// 11. POST /api/students/:id/remove-photo - Remove student photo
router.post('/:id/remove-photo', requireRole('admin', 'coordinator'), async (req, res, next) => {
  const studentId = req.params.id;
  try {
    const [rows] = await db.query('SELECT photo FROM students WHERE id = ?', [studentId]);
    if (rows.length > 0 && rows[0].photo) {
      const oldPath = path.join(uploadDir, rows[0].photo);
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch (_) {
          // Ignore unlink errors for stale paths
        }
      }
    }

    await db.query('UPDATE students SET photo = NULL WHERE id = ?', [studentId]);
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

// 12. POST /api/students/bulk-symbol - Update multiple symbol numbers
router.post('/bulk-symbol', requireRole('admin', 'coordinator'), validate(bulkSymbolSchema), async (req, res, next) => {
  const { students } = req.body;
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const st of students) {
      if (!st.id) continue;
      await conn.query('UPDATE students SET symbol_no = ? WHERE id = ?', [st.symbol_no || null, st.id]);
    }
    await conn.commit();
    res.json({ message: 'Symbol numbers updated successfully' });
  } catch (error) {
    await conn.rollback();
    next(error);
  } finally {
    conn.release();
  }
});

module.exports = router;
