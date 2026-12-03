const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('../mysqlClient');
const { requireRole } = require('../middleware/authorize');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'homework');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `homework-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
});

async function ensureHomeworkSchema() {
  await db.query(`
    CREATE TABLE IF NOT EXISTS homework_assignments (
      id INT AUTO_INCREMENT PRIMARY KEY,
      teacher_id INT NOT NULL,
      class_id INT NOT NULL,
      section_id INT NULL,
      subject_id INT NOT NULL,
      topic VARCHAR(255) DEFAULT NULL,
      homework_type VARCHAR(50) NOT NULL DEFAULT 'practice',
      title VARCHAR(255) NOT NULL,
      instructions TEXT,
      assigned_date DATE DEFAULT NULL,
      due_date DATE NOT NULL,
      require_submission TINYINT(1) NOT NULL DEFAULT 1,
      submission_type VARCHAR(20) NOT NULL DEFAULT 'online',
      max_marks INT NOT NULL DEFAULT 0,
      allow_late_submission TINYINT(1) NOT NULL DEFAULT 1,
      is_draft TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_teacher (teacher_id),
      INDEX idx_class (class_id, section_id),
      INDEX idx_subject (subject_id),
      INDEX idx_due_date (due_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS homework_resources (
      id INT AUTO_INCREMENT PRIMARY KEY,
      homework_id INT NOT NULL,
      file_name VARCHAR(255) NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      file_url VARCHAR(500) NOT NULL,
      file_size BIGINT NOT NULL DEFAULT 0,
      mime_type VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_homework (homework_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS homework_submissions (
      id INT AUTO_INCREMENT PRIMARY KEY,
      homework_id INT NOT NULL,
      student_id INT NOT NULL,
      submitted_at TIMESTAMP NULL DEFAULT NULL,
      file_url VARCHAR(500) DEFAULT NULL,
      file_name VARCHAR(255) DEFAULT NULL,
      status VARCHAR(30) NOT NULL DEFAULT 'pending',
      marks INT DEFAULT NULL,
      remarks TEXT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_homework (homework_id),
      INDEX idx_student (student_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
}
ensureHomeworkSchema();

// Returns the teacher's row ID, or null for non-teacher roles (e.g. admin).
// Falls back to req.user.id ONLY when teacher_id is explicitly set on the user
// (which authMiddleware populates for teacher/coordinator accounts).
// Admin users have no teacher_id — returning req.user.id (a user-table ID) would
// corrupt any teacher-ownership check.
const getTeacherId = (req) => req.user?.teacher_id ?? null;

async function teacherTeachesSubject(tid, classId, sectionId, subjectId) {
  const [[match]] = await db.query(
    `
      SELECT 1 FROM (
        SELECT cs.class_id, cs.section_id, cse.subject_id
        FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cse.teacher_id = ?
        UNION ALL
        SELECT cs.class_id, cs.section_id, cso.subject_id
        FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id
        WHERE cso.teacher_id = ?
      ) AS t
      WHERE t.class_id = ?
        AND (t.section_id = ? OR (t.section_id IS NULL AND ? IS NULL))
        AND t.subject_id = ?
      LIMIT 1
    `,
    [tid, tid, classId, sectionId || null, sectionId || null, subjectId],
  );
  return !!match;
}

async function syncHomeworkSubmissionRows(homeworkId, classId, sectionId) {
  if (!homeworkId || !classId) return;

  const [students] = await db.query(
    `
      SELECT id
      FROM students
      WHERE class_id = ?
        AND (? IS NULL OR section_id = ? OR (section_id IS NULL AND ? IS NULL))
        AND (status IS NULL OR status NOT IN ('left', 'passout'))
    `,
    [classId, sectionId ?? null, sectionId ?? null, sectionId ?? null],
  );

  if (!students.length) return;

  const studentIds = students.map((student) => student.id);
  const [existingRows] = await db.query(
    `SELECT student_id FROM homework_submissions WHERE homework_id = ? AND student_id IN (?)`,
    [homeworkId, studentIds],
  );

  const existingSet = new Set(existingRows.map((row) => row.student_id));
  const missingRows = studentIds
    .filter((studentId) => !existingSet.has(studentId))
    .map((studentId) => [homeworkId, studentId, 'pending', null, null, null]);

  if (!missingRows.length) return;

  await db.query(
    `
      INSERT INTO homework_submissions (homework_id, student_id, status, marks, remarks, submitted_at)
      VALUES ?
    `,
    [missingRows],
  );
}

router.get('/', async (req, res, next) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: 'Not a teacher account' });

  try {
    const [rows] = await db.query(
      `
        SELECT h.id, h.teacher_id, h.class_id, h.section_id,
               h.subject_id, h.topic, h.homework_type, h.title, h.instructions,
               h.assigned_date, h.due_date, h.require_submission, h.submission_type,
               h.max_marks, h.allow_late_submission, h.is_draft,
               c.name AS class_name,
               sec.name AS section_name,
               s.subject_name,
               COUNT(hr.id) AS resource_count,
               COALESCE((
                 SELECT COUNT(*)
                 FROM students st
                 WHERE st.class_id = h.class_id
                   AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                   AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
               ), 0) AS total_students,
               COALESCE((
                 SELECT COUNT(*)
                 FROM homework_submissions hs
                 WHERE hs.homework_id = h.id
                   AND hs.status IN ('submitted', 'evaluated')
               ), 0) AS submitted_count,
               CASE
                 WHEN h.is_draft = 1 THEN 'Draft'
                 WHEN COALESCE((
                   SELECT COUNT(*)
                   FROM students st
                   WHERE st.class_id = h.class_id
                     AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                     AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
                 ), 0) > 0
                  AND COALESCE((
                    SELECT COUNT(*)
                    FROM homework_submissions hs
                    WHERE hs.homework_id = h.id
                      AND hs.status IN ('submitted', 'evaluated')
                  ), 0) = COALESCE((
                    SELECT COUNT(*)
                    FROM students st
                    WHERE st.class_id = h.class_id
                      AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                      AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
                  ), 0)
                   THEN 'Completed'
                 WHEN COALESCE((
                   SELECT COUNT(*)
                   FROM homework_submissions hs
                   WHERE hs.homework_id = h.id
                     AND hs.status IN ('submitted', 'evaluated')
                 ), 0) / NULLIF(COALESCE((
                   SELECT COUNT(*)
                   FROM students st
                   WHERE st.class_id = h.class_id
                     AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                     AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
                 ), 0), 0) >= 0.8 THEN 'Published'
                 WHEN h.due_date IS NOT NULL AND h.due_date < CURDATE() THEN 'Due Soon'
                 ELSE 'Published'
               END AS status,
               ROUND(
                 CASE
                   WHEN COALESCE((
                     SELECT COUNT(*)
                     FROM students st
                     WHERE st.class_id = h.class_id
                       AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                       AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
                   ), 0) > 0 THEN (
                     COALESCE((
                       SELECT COUNT(*)
                       FROM homework_submissions hs
                       WHERE hs.homework_id = h.id
                         AND hs.status IN ('submitted', 'evaluated')
                     ), 0) * 100.0) / COALESCE((
                       SELECT COUNT(*)
                       FROM students st
                       WHERE st.class_id = h.class_id
                         AND (h.section_id IS NULL OR st.section_id = h.section_id OR (st.section_id IS NULL AND h.section_id IS NULL))
                         AND (st.status IS NULL OR st.status NOT IN ('left', 'passout'))
                     ), 1)
                   ELSE 0
                 END,
                 0
               ) AS percentage
        FROM homework_assignments h
        LEFT JOIN classes c ON c.id = h.class_id
        LEFT JOIN sections sec ON sec.id = h.section_id
        LEFT JOIN subjects s ON s.id = h.subject_id
        LEFT JOIN homework_resources hr ON hr.homework_id = h.id
        WHERE h.teacher_id = ?
        GROUP BY h.id
        ORDER BY h.created_at DESC
      `,
      [tid],
    );

    res.json(rows.map((row) => ({
      ...row,
      total_count: Number(row.total_students || 0),
      submitted_count: Number(row.submitted_count || 0),
      percentage: Number(row.percentage || 0),
      status: row.status || (row.is_draft ? 'Draft' : 'Published'),
    })));
  } catch (err) {
    next(err);
  }
});

router.get('/:id/submissions', async (req, res, next) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: 'Not a teacher account' });

  try {
    const [[homework]] = await db.query(
      'SELECT class_id, section_id FROM homework_assignments WHERE id = ? AND teacher_id = ?',
      [req.params.id, tid],
    );

    if (!homework) {
      return res.status(404).json({ error: 'Homework not found' });
    }

    await syncHomeworkSubmissionRows(req.params.id, homework.class_id, homework.section_id || null);

    const [rows] = await db.query(
      `
        SELECT hs.*, st.first_name, st.last_name, st.roll_no, st.symbol_no,
               st.gender, st.photo,
               c.name AS class_name, sec.name AS section_name
        FROM homework_submissions hs
        JOIN students st ON st.id = hs.student_id
        LEFT JOIN classes c ON c.id = st.class_id
        LEFT JOIN sections sec ON sec.id = st.section_id
        WHERE hs.homework_id = ?
        ORDER BY hs.created_at DESC
      `,
      [req.params.id],
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.put('/:homeworkId/submission/:submissionId', requireRole('admin', 'coordinator', 'teacher'), async (req, res, next) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: 'Not a teacher account' });

  try {
    const { homeworkId, submissionId } = req.params;
    const { marks, remarks, status } = req.body;

    // Verify homework ownership
    const [[hw]] = await db.query(
      'SELECT teacher_id FROM homework_assignments WHERE id = ?',
      [homeworkId]
    );

    if (!hw) return res.status(404).json({ error: 'Homework not found' });
    if (hw.teacher_id !== tid) return res.status(403).json({ error: 'Not authorized' });

    // Update submission
    await db.query(
      `
        UPDATE homework_submissions
        SET marks = ?, remarks = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND homework_id = ?
      `,
      [marks || 0, remarks || null, status || 'evaluated', submissionId, homeworkId]
    );

    res.json({ id: submissionId, message: 'Submission evaluated successfully' });
  } catch (err) {
    next(err);
  }
});

// Update homework assignment
router.put('/:id', requireRole('admin', 'coordinator', 'teacher'), upload.array('resource_files', 10), async (req, res, next) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: 'Not a teacher account' });

  try {
    const rawPayload = typeof req.body?.data === 'string' ? JSON.parse(req.body.data) : req.body;
    const payload = rawPayload || {};

    const {
      class_id,
      section_id,
      subject_id,
      topic,
      homework_type,
      title,
      instructions,
      assigned_date,
      due_date,
      require_submission,
      submission_type,
      max_marks,
      allow_late_submission,
    } = payload;

    if (!class_id || !subject_id || !title || !due_date) {
      return res.status(400).json({ error: 'Please fill in all required fields.' });
    }

    // Verify homework exists and teacher owns it
    const [[homework]] = await db.query(
      'SELECT teacher_id, class_id as old_class_id, section_id as old_section_id FROM homework_assignments WHERE id = ?',
      [req.params.id]
    );

    if (!homework) return res.status(404).json({ error: 'Homework not found' });
    if (homework.teacher_id !== tid) return res.status(403).json({ error: 'Not authorized' });

    const canTeach = await teacherTeachesSubject(tid, Number(class_id), section_id ? Number(section_id) : null, Number(subject_id));
    if (!canTeach) {
      return res.status(403).json({ error: 'You are not assigned to teach this class and subject.' });
    }

    // Update homework assignment
    await db.query(
      `
        UPDATE homework_assignments
        SET class_id = ?, section_id = ?, subject_id = ?, topic = ?, homework_type = ?,
            title = ?, instructions = ?, assigned_date = ?, due_date = ?,
            require_submission = ?, submission_type = ?, max_marks = ?,
            allow_late_submission = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `,
      [
        Number(class_id),
        section_id ? Number(section_id) : null,
        Number(subject_id),
        topic || null,
        homework_type || 'practice',
        title.trim(),
        instructions || null,
        assigned_date || null,
        due_date,
        require_submission === undefined ? 1 : Number(Boolean(require_submission)),
        submission_type || 'online',
        Number(max_marks || 0),
        allow_late_submission === undefined ? 1 : Number(Boolean(allow_late_submission)),
        req.params.id,
      ]
    );

    // If class or section changed, resync submission rows
    if (Number(class_id) !== homework.old_class_id || section_id !== homework.old_section_id) {
      await syncHomeworkSubmissionRows(req.params.id, Number(class_id), section_id ? Number(section_id) : null);
    }

    // Handle new resource files if provided
    if (Array.isArray(req.files) && req.files.length > 0) {
      const fileRows = req.files.map((file) => [
        req.params.id,
        file.filename,
        file.originalname,
        `/uploads/homework/${file.filename}`,
        file.size,
        file.mimetype,
      ]);

      if (fileRows.length > 0) {
        await db.query(
          `INSERT INTO homework_resources (homework_id, file_name, original_name, file_url, file_size, mime_type) VALUES ?`,
          [fileRows],
        );
      }
    }

    res.json({
      id: req.params.id,
      message: 'Homework updated successfully',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('admin', 'coordinator', 'teacher'), upload.array('resource_files', 10), async (req, res, next) => {
  const tid = getTeacherId(req);
  if (!tid) return res.status(403).json({ error: 'Not a teacher account' });

  try {
    const rawPayload = typeof req.body?.data === 'string' ? JSON.parse(req.body.data) : req.body;
    const payload = rawPayload || {};

    const {
      class_id,
      section_id,
      subject_id,
      topic,
      homework_type,
      title,
      instructions,
      assigned_date,
      due_date,
      require_submission,
      submission_type,
      max_marks,
      allow_late_submission,
    } = payload;

    if (!class_id || !subject_id || !title || !due_date) {
      return res.status(400).json({ error: 'Please fill in all required fields.' });
    }

    const canTeach = await teacherTeachesSubject(tid, Number(class_id), section_id ? Number(section_id) : null, Number(subject_id));
    if (!canTeach) {
      return res.status(403).json({ error: 'You are not assigned to teach this class and subject.' });
    }

    const [result] = await db.query(
      `
        INSERT INTO homework_assignments (
          teacher_id, class_id, section_id, subject_id, topic, homework_type,
          title, instructions, assigned_date, due_date, require_submission,
          submission_type, max_marks, allow_late_submission, is_draft
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        tid,
        Number(class_id),
        section_id ? Number(section_id) : null,
        Number(subject_id),
        topic || null,
        homework_type || 'practice',
        title.trim(),
        instructions || null,
        assigned_date || null,
        due_date,
        require_submission === undefined ? 1 : Number(Boolean(require_submission)),
        submission_type || 'online',
        Number(max_marks || 0),
        allow_late_submission === undefined ? 1 : Number(Boolean(allow_late_submission)),
        req.query.draft === 'true' ? 1 : 0,
      ],
    );

    const homeworkId = result.insertId;

    await syncHomeworkSubmissionRows(homeworkId, Number(class_id), section_id ? Number(section_id) : null);

    if (Array.isArray(req.files) && req.files.length > 0) {
      const fileRows = req.files.map((file) => [
        homeworkId,
        file.filename,
        file.originalname,
        `/uploads/homework/${file.filename}`,
        file.size,
        file.mimetype,
      ]);

      if (fileRows.length > 0) {
        await db.query(
          `INSERT INTO homework_resources (homework_id, file_name, original_name, file_url, file_size, mime_type) VALUES ?`,
          [fileRows],
        );
      }
    }

    res.status(201).json({
      id: homeworkId,
      message: req.query.draft === 'true' ? 'Homework saved as draft' : 'Homework assigned successfully',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
