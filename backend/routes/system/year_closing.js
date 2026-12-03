const express = require('express');
const router = express.Router();
const pool = require('../../mysqlClient');
const { requireRole } = require('../../middleware/authorize');

/**
 * POST /api/year-closing/execute
 * Body: { settings, mapping, passoutClassIds }
 *   settings: { fromYear, toYear, examType, promoteTo, rollNoLogic, sectionLogic, closingPwd, forwardFeeMapping, forwardTransport, forwardDiscount }
 *   mapping:  [{ fromClassId, fromClassName, toClassId, examId, isAll, selectedStudents }]
 *   passoutClassIds: [classId, ...] — classes whose students are marked as passout
 */
router.post('/execute', requireRole('admin', 'superadmin'), async (req, res) => {
  const { settings, mapping, passoutClassIds = [] } = req.body;

  if (!settings?.fromYear || !settings?.toYear) {
    return res.status(400).json({ error: 'Source and Destination Academic Years are required.' });
  }
  if (settings.fromYear === settings.toYear) {
    return res.status(400).json({ error: 'Source and Destination years must be different.' });
  }
  if (!settings.closingPwd) {
    return res.status(400).json({ error: 'Closing password is required.' });
  }
  if (!Array.isArray(mapping) || mapping.length === 0) {
    return res.status(400).json({ error: 'Class mapping is empty.' });
  }

  // Resolve year names
  let fromYearName = String(settings.fromYear);
  let toYearName = String(settings.toYear);
  try {
    const [[fy]] = await pool.query('SELECT year_name, is_closed FROM academic_years WHERE id = ?', [settings.fromYear]);
    const [[ty]] = await pool.query('SELECT year_name FROM academic_years WHERE id = ?', [settings.toYear]);
    if (fy) {
      if (fy.is_closed === 1) {
        return res.status(400).json({ error: `Source Academic Year "${fy.year_name}" is already closed.` });
      }
      fromYearName = fy.year_name;
    }
    if (ty) toYearName = ty.year_name;
  } catch (err) {
    return res.status(500).json({ error: 'Failed to verify academic years: ' + err.message });
  }

  const sectionLogic = settings.sectionLogic || 'Keep Same Section';
  const sectionUpdate = sectionLogic === 'Clear Section' ? ', section_id = NULL' : '';

  let totalPromoted = 0;
  let totalPassout = 0;
  let totalSkipped = 0;
  const errors = [];

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const row of mapping) {
      if (!row.toClassId || row.toClassId === '') {
        totalSkipped++;
        continue;
      }

      // Graduated / Passout logic
      if (row.toClassId === 'graduated' || passoutClassIds.includes(Number(row.fromClassId)) || passoutClassIds.includes(String(row.fromClassId))) {
        try {
          const [gradStudents] = await conn.query(
            `SELECT id, class_id, section_id, roll_no FROM students WHERE class_id = ? AND academic_year = ? AND status NOT IN ('left','passout')`,
            [row.fromClassId, fromYearName]
          );
          if (gradStudents.length > 0) {
            const ids = gradStudents.map(s => s.id);
            
            // Snapshot before graduating
            for (const ss of gradStudents) {
              const [existing] = await conn.query(
                `SELECT id FROM student_year_history WHERE student_id = ? AND academic_year = ? LIMIT 1`,
                [ss.id, fromYearName]
              );
              if (existing.length === 0) {
                await conn.query(
                  `INSERT INTO student_year_history (student_id, academic_year, class_id, class_name, section_id, roll_no) VALUES (?, ?, ?, ?, ?, ?)`,
                  [ss.id, fromYearName, ss.class_id, row.fromClassName, ss.section_id, ss.roll_no]
                );
              }
            }

            const passoutLabel = `${row.fromClassName}_Passout_${fromYearName}`;
            await conn.query(
              `UPDATE students SET status = 'passout', passout_class = ?, academic_year = ? WHERE id IN (?)`,
              [passoutLabel, toYearName, ids]
            );
            totalPassout += ids.length;
          }
        } catch (err) {
          errors.push(`Passout "${row.fromClassName}": ${err.message}`);
        }
        continue;
      }

      try {
        const toClassId = parseInt(row.toClassId, 10);

        // Get students strictly scoped to fromClass + fromYear
        let studentIds = [];
        if (!row.isAll && Array.isArray(row.selectedStudents) && row.selectedStudents.length > 0) {
          const [verified] = await conn.query(
            `SELECT id FROM students WHERE id IN (?) AND class_id = ? AND academic_year = ?`,
            [row.selectedStudents, row.fromClassId, fromYearName]
          );
          studentIds = verified.map(s => s.id);
        } else {
          const [students] = await conn.query(
            `SELECT id FROM students WHERE class_id = ? AND academic_year = ? ORDER BY roll_no ASC`,
            [row.fromClassId, fromYearName]
          );
          studentIds = students.map(s => s.id);
        }

        if (studentIds.length === 0) {
          totalSkipped++;
          continue;
        }

        // ── Snapshot current class/section/roll into student_year_history BEFORE promoting ──
        try {
          const [snapStudents] = await conn.query(
            `SELECT id, class_id, section_id, roll_no, academic_year FROM students WHERE id IN (?)`,
            [studentIds]
          );
          for (const ss of snapStudents) {
            const [existing] = await conn.query(
              `SELECT id FROM student_year_history WHERE student_id = ? AND academic_year = ? LIMIT 1`,
              [ss.id, ss.academic_year || fromYearName]
            );
            if (existing.length === 0) {
              await conn.query(
                `INSERT INTO student_year_history (student_id, academic_year, class_id, class_name, section_id, roll_no) VALUES (?, ?, ?, ?, ?, ?)`,
                [ss.id, ss.academic_year || fromYearName, ss.class_id, row.fromClassName, ss.section_id, ss.roll_no]
              );
            }
          }
        } catch (snapErr) {
          errors.push(`Snapshot "${row.fromClassName}": ${snapErr.message}`);
        }

        // Apply roll number and promotion updates
        if (settings.rollNoLogic === 'Set Zero(0) to all') {
          await conn.query(
            `UPDATE students SET class_id = ?, roll_no = 0, academic_year = ?${sectionUpdate} WHERE id IN (?)`,
            [toClassId, toYearName, studentIds]
          );
          totalPromoted += studentIds.length;
        } else if (settings.rollNoLogic === 'Alphabetically') {
          const [sorted] = await conn.query(
            `SELECT id FROM students WHERE id IN (?) ORDER BY first_name ASC, last_name ASC`,
            [studentIds]
          );
          for (let i = 0; i < sorted.length; i++) {
            await conn.query(
              `UPDATE students SET class_id = ?, roll_no = ?, academic_year = ?${sectionUpdate} WHERE id = ?`,
              [toClassId, i + 1, toYearName, sorted[i].id]
            );
          }
          totalPromoted += sorted.length;
        } else {
          // Keep existing roll_no
          await conn.query(
            `UPDATE students SET class_id = ?, academic_year = ?${sectionUpdate} WHERE id IN (?)`,
            [toClassId, toYearName, studentIds]
          );
          totalPromoted += studentIds.length;
        }

      } catch (err) {
        errors.push(`Class "${row.fromClassName}": ${err.message}`);
      }
    }

    // ── Close source year and activate destination year ────────────────────────
    await conn.query(
      'UPDATE academic_years SET is_closed = 1, is_active = 0, closed_at = NOW() WHERE id = ?',
      [settings.fromYear]
    );
    await conn.query(
      'UPDATE academic_years SET is_active = 1 WHERE id = ?',
      [settings.toYear]
    );

    // ── Forward Subject Mappings ──────────────────────────────────────────────
    try {
      const [fromMappings] = await conn.query(
        `SELECT * FROM subject_mappings WHERE academic_year = ?`,
        [fromYearName]
      );
      for (const sm of fromMappings) {
        await conn.query(
          `INSERT IGNORE INTO subject_mappings 
           (class_name, section_name, subject_name, paper_type, code_th, code_pr, ch_th, ch_pr, is_optional, is_extra, academic_year)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [sm.class_name, sm.section_name, sm.subject_name, sm.paper_type,
           sm.code_th, sm.code_pr, sm.ch_th, sm.ch_pr,
           sm.is_optional, sm.is_extra, toYearName]
        );
      }
    } catch (err) {
      errors.push(`Subject mapping forward: ${err.message}`);
    }

    // ── Optional Forward: Fee Structures / Items ──────────────────────────────
    if (settings.forwardFeeMapping) {
      try {
        const [feeMappings] = await conn.query(
          `SELECT * FROM fee_structures WHERE academic_year = ?`,
          [fromYearName]
        );
        for (const fm of feeMappings) {
          await conn.query(
            `INSERT IGNORE INTO fee_structures 
             (class_id, fee_head_id, amount, academic_year)
             VALUES (?, ?, ?, ?)`,
            [fm.class_id, fm.fee_head_id, fm.amount, toYearName]
          );
        }
      } catch (_) {
        // Table or columns may be named differently; ignore gracefully
      }
    }

    // ── Log the Year Closing event ────────────────────────────────────────────
    try {
      await conn.query(
        `INSERT INTO year_closing_log (from_year_id, to_year_id, total_promoted, total_skipped, settings_json, created_at)
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [settings.fromYear, settings.toYear, totalPromoted, totalSkipped, JSON.stringify({ ...settings, passoutClassIds, totalPassout })]
      );
    } catch (_) { }

    await conn.commit();

  } catch (err) {
    await conn.rollback();
    console.error('Year closing transaction error:', err);
    return res.status(500).json({ error: err.message });
  } finally {
    conn.release();
  }

  if (errors.length > 0) {
    return res.status(207).json({
      message: `Year closing completed with ${errors.length} warning(s). ${totalPromoted} promoted, ${totalPassout} passed out. "${toYearName}" is now active.`,
      totalPromoted, totalPassout, totalSkipped, errors,
    });
  }

  res.json({
    message: `Year closing from "${fromYearName}" to "${toYearName}" completed! ${totalPromoted} student(s) promoted, ${totalPassout} passed out. "${toYearName}" is now the active academic year.`,
    totalPromoted, totalPassout, totalSkipped,
    newActiveYear: toYearName
  });
});

/**
 * GET /api/year-closing/log
 */
router.get('/log', requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT ycl.*, ay1.year_name AS from_year_name, ay2.year_name AS to_year_name
       FROM year_closing_log ycl
       LEFT JOIN academic_years ay1 ON ay1.id = ycl.from_year_id
       LEFT JOIN academic_years ay2 ON ay2.id = ycl.to_year_id
       ORDER BY ycl.created_at DESC LIMIT 20`
    );
    res.json(rows);
  } catch (_) {
    res.json([]);
  }
});

module.exports = router;