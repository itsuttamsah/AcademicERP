const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// Helper to validate and parse academic year safely
const getAcademicYear = (req) => {
    return req.query.academic_year || req.body.academic_year || null;
};

// ==========================================
// Zod Schemas
// ==========================================

const academicYearQuerySchema = z.object({
    academic_year: z.string().min(1, 'academic_year is required.')
});

const postClassRulesSchema = z.object({
    academic_year: z.union([z.string(), z.number()]).transform(String),
    mappings: z.array(z.object({
        class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).default(0)
    }))
});

const getSectionQuerySchema = z.object({
    class_id: z.string().regex(/^\d+$/, 'class_id must be a number'),
    section_id: z.string().optional().nullable(),
    head_for: z.string().optional().nullable(),
    academic_year: z.string().min(1, 'academic_year is required.')
});

const postSectionIndividualSchema = z.object({
    academic_year: z.union([z.string(), z.number()]).transform(String),
    statuses: z.array(z.object({
        student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        is_day_boarder: z.union([z.boolean(), z.number()]).transform(Boolean).optional()
    })).optional().default([]),
    entries: z.array(z.object({
        student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).default(0)
    }))
});

const postMiscClassRulesSchema = z.object({
    class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    academic_year: z.union([z.string(), z.number()]).transform(String),
    mappings: z.array(z.object({
        fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).default(0)
    }))
});

const studentIdParamSchema = z.object({
    studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number)
});

const studentAndFeeParamSchema = z.object({
    studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number),
    feeItemId: z.string().regex(/^\d+$/, 'Invalid fee item ID').transform(Number)
});

const postStudentIndividualSchema = z.object({
    academic_year: z.union([z.string(), z.number()]).transform(String),
    overrides: z.array(z.object({
        fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
        amount: z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]).optional(),
        is_waived: z.union([z.boolean(), z.number()]).transform(Boolean).optional().default(false),
        reason: z.string().trim().optional().nullable(),
        remove: z.boolean().optional().default(false)
    }))
});

// GET /api/fee-mappings/class-rules
// Returns all classes, all fee items, and existing mappings
router.get('/class-rules', requireRole('admin', 'coordinator', 'accountant'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
    try {
        const academicYear = getAcademicYear(req);

        // 1. Get all active classes
        const [classes] = await db.query('SELECT id, name, order_no FROM classes WHERE is_active = 1 ORDER BY order_no ASC, id ASC');

        // 2. Get fee items — Class Rules only covers the core academic heads.
        // Everything else (ECA Fee, Miscellaneous Fee, Hostel Fee, Transport
        // Fee, etc.) is scoped to its own dedicated tab instead.
        const CLASS_RULES_HEADS = ['General Fees', 'Admission Fee', 'Examination Fee', 'Day Boarders Fee'];
        const [feeItems] = await db.query(
            `SELECT id, fee_head_name as name, fee_head_name, head_for, order_no FROM fee_items
             WHERE is_active = 1 AND head_for IN (${CLASS_RULES_HEADS.map(() => '?').join(',')})
             ORDER BY order_no ASC, id ASC`,
            CLASS_RULES_HEADS
        );

        if (!academicYear) {
            return res.status(400).json({ error: 'academic_year is required.' });
        }

        // 3. Get existing mappings
        const mappingQuery = 'SELECT class_id, fee_item_id, amount FROM class_fee_mappings WHERE academic_year_id = ?';
        const [mappings] = await db.query(mappingQuery, [academicYear]);

        // Format mappings as a nested object: mappingsMap[classId][feeItemId] = amount
        const mappingsMap = {};
        classes.forEach(c => {
            mappingsMap[c.id] = {};
            feeItems.forEach(fi => {
                mappingsMap[c.id][fi.id] = 0; // Default amount
            });
        });

        mappings.forEach(m => {
            if (mappingsMap[m.class_id]) {
                mappingsMap[m.class_id][m.fee_item_id] = Number(m.amount);
            }
        });

        res.json({
            classes,
            feeItems,
            mappings: mappingsMap
        });
    } catch (error) {
        console.error('Error fetching class fee rules:', error);
        res.status(500).json({ error: 'Failed to fetch class rules data.' });
    }
});

// POST /api/fee-mappings/class-rules
// Save the class-wise rules
// Body expects: { mappings: [{ class_id, fee_item_id, amount }, ...], academic_year: 1 }
router.post('/class-rules', requireRole('admin', 'coordinator', 'accountant'), validate(postClassRulesSchema, 'body'), async (req, res, next) => {
    const { mappings } = req.body;
    const academicYear = getAcademicYear(req);

    // academic_year_id is nullable at the DB level to support a "global
    // default" row (see feeCalculationService's fallback query), but this
    // route is the only writer of this table and no current UI flow means
    // to write a global default. Require it explicitly here so a missing
    // param fails loudly instead of silently landing as NULL.
    if (!academicYear) {
        return res.status(400).json({ error: 'academic_year is required.' });
    }
    if (!Array.isArray(mappings)) {
        return res.status(400).json({ error: 'Mappings must be an array.' });
    }

    const conn = await db.getConnection();
    try {
        await conn.beginTransaction();

        for (const mapping of mappings) {
            const { class_id, fee_item_id, amount } = mapping;
            if (!class_id || !fee_item_id || amount === undefined) continue;
            await conn.query(`
                INSERT INTO class_fee_mappings (class_id, fee_item_id, amount, academic_year_id)
                VALUES (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE amount = VALUES(amount), updated_at = CURRENT_TIMESTAMP
            `, [class_id, fee_item_id, Number(amount) || 0, academicYear]);
        }

        await conn.commit();
        res.json({ message: 'Class fee rules saved successfully.' });
    } catch (error) {
        await conn.rollback();
        console.error('Error saving class fee rules:', error);
        res.status(500).json({ error: 'Failed to save class fee rules.' });
    } finally {
        conn.release();
    }
});


// ── Individual Assignment ──────────────────────────────────────────────────
// Per-student overrides on top of a class's default fee mapping.

// GET /api/fee-mappings/individual/overridden?academic_year=
// Summary list: every student who has at least one override this year.
// IMPORTANT: this specific route must be registered before '/individual/:studentId'
// or Express will try to match "overridden" as a :studentId param.
router.get('/individual/overridden', requireRole('admin', 'coordinator', 'accountant'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
    const academicYear = getAcademicYear(req);
    if (!academicYear) {
        return res.status(400).json({ error: 'academic_year is required.' });
    }
    try {
        const [rows] = await db.query(`
            SELECT
                s.id AS student_id,
                s.first_name, s.middle_name, s.last_name,
                s.roll_no,
                c.name AS class_name,
                COUNT(*) AS override_count,
                MAX(sfm.updated_at) AS last_updated
            FROM student_fee_mappings sfm
            JOIN students s ON s.id = sfm.student_id
            LEFT JOIN classes c ON s.class_id = c.id
            WHERE sfm.academic_year_id = ?
            GROUP BY s.id, s.first_name, s.middle_name, s.last_name, s.roll_no, c.name
            ORDER BY last_updated DESC
        `, [academicYear]);

        const result = rows.map(r => ({
            student_id: r.student_id,
            student_name: [r.first_name, r.middle_name, r.last_name].filter(Boolean).join(' '),
            roll_no: r.roll_no,
            class_name: r.class_name,
            override_count: r.override_count,
            last_updated: r.last_updated
        }));
        res.json(result);
    } catch (error) {
        console.error('Error fetching overridden students:', error);
        res.status(500).json({ error: 'Failed to fetch students with custom fees.' });
    }
});

// ── Record modal: bulk view/edit for a whole Class-Section ─────────────────
// GET /api/fee-mappings/individual/section?class_id=&section_id=&academic_year=
// Returns every student in that class-section, the class's default fee
// amounts (same for all of them), and each student's existing overrides.
// IMPORTANT: like '/individual/overridden' above, this must be registered
// before '/individual/:studentId' or Express will treat "section" as a
// :studentId value and this route will never be reached (404).
router.get('/individual/section', requireRole('admin', 'coordinator', 'accountant'), validate(getSectionQuerySchema, 'query'), async (req, res, next) => {
    const { class_id, section_id, head_for } = req.query;
    const academicYear = getAcademicYear(req);
    if (!academicYear) return res.status(400).json({ error: 'academic_year is required.' });
    if (!class_id) return res.status(400).json({ error: 'class_id is required.' });

    try {
        // Students in this class (+ section, if given)
        let studentQuery = `
                 SELECT s.id, s.first_name, s.middle_name, s.last_name, s.registration_no,
                     s.roll_no, s.gender, s.father_name, s.contact_no, s.father_contact,
                     c.name AS class_name, sec.name AS section_name,
                     COALESCE(db.is_day_boarder, 0) AS is_day_boarder
            FROM students
                 s LEFT JOIN classes c ON c.id = s.class_id
                LEFT JOIN sections sec ON sec.id = s.section_id
                LEFT JOIN student_day_boarder_status db
                    ON db.student_id = s.id AND db.academic_year_id = ?
                        WHERE s.class_id = ?
                            AND (s.status != 'left' OR s.status IS NULL)
        `;
             const studentParams = [academicYear, class_id];
        if (section_id) {
            studentQuery += ' AND section_id = ?';
            studentParams.push(section_id);
        }
        // Roll numbers are stored as text in some installations. Cast them
        // numerically so the list is 1, 2, 10 rather than 1, 10, 2.
        studentQuery += " ORDER BY CASE WHEN roll_no IS NULL OR roll_no = '' THEN 1 ELSE 0 END, CAST(roll_no AS UNSIGNED) ASC, id ASC";
        const [studentRows] = await db.query(studentQuery, studentParams);

        const students = studentRows.map(s => ({
            id: s.id,
            registration_no: s.registration_no,
            name: [s.first_name, s.middle_name, s.last_name].filter(Boolean).join(' '),
            roll_no: s.roll_no,
            gender: s.gender,
            father_name: s.father_name,
            contact_no: s.contact_no || s.father_contact || '',
            class_name: s.class_name,
            section_name: s.section_name,
            is_day_boarder: Boolean(s.is_day_boarder)
        }));

        // Class defaults (same fee list/amounts for every student in this class)
        // Optionally scoped to one or more fee Heads (e.g. 'ECA Fee,Miscellaneous Fee'
        // for the Extra-Curriculum tab) so this one endpoint serves both the
        // full Record modal and any tab that only cares about certain heads.
        const mappingTable = head_for?.trim() === 'Miscellaneous Fee'
            ? 'miscellaneous_class_fee_mappings'
            : 'class_fee_mappings';
        let classDefaultsQuery = `
            SELECT fi.id AS fee_item_id, fi.fee_head_name AS name,
                    COALESCE(cfm.amount, 0) AS class_amount
             FROM fee_items fi
             LEFT JOIN ${mappingTable} cfm
                    ON cfm.fee_item_id = fi.id
                   AND cfm.class_id = ?
                   AND cfm.academic_year_id = ?
             WHERE fi.is_active = 1
        `;
        const classDefaultsParams = [class_id, academicYear];
        if (head_for) {
            const heads = head_for.split(',').map(h => h.trim()).filter(Boolean);
            if (heads.length > 0) {
                classDefaultsQuery += ` AND fi.head_for IN (${heads.map(() => '?').join(',')})`;
                classDefaultsParams.push(...heads);
            }
        }
        classDefaultsQuery += ' ORDER BY fi.order_no ASC, fi.id ASC';
        const [classDefaults] = await db.query(classDefaultsQuery, classDefaultsParams);
        const feeItems = classDefaults.map(fi => ({
            fee_item_id: fi.fee_item_id,
            name: fi.name,
            class_amount: Number(fi.class_amount)
        }));

        // Existing overrides for every student in this list, in one query
        const studentIds = students.map(s => s.id);
        const overridesMap = {};
        if (studentIds.length > 0) {
            const [overrideRows] = await db.query(
                `SELECT student_id, fee_item_id, amount
                 FROM student_fee_mappings
                 WHERE academic_year_id = ? AND student_id IN (${studentIds.map(() => '?').join(',')})`,
                [academicYear, ...studentIds]
            );
            overrideRows.forEach(o => {
                if (!overridesMap[o.student_id]) overridesMap[o.student_id] = {};
                overridesMap[o.student_id][o.fee_item_id] = Number(o.amount);
            });
        }

        res.json({ students, feeItems, overrides: overridesMap });
    } catch (error) {
        console.error('Error fetching section fee assignment:', error);
        res.status(500).json({ error: 'Failed to fetch section fee data.' });
    }
});

// POST /api/fee-mappings/individual/section
// Bulk save from the Record modal's Set tab.
// Body: { academic_year, entries: [{ student_id, fee_item_id, amount }, ...] }
// Amount-only by design (no per-cell waive/reason here) — a fixed reason is
// recorded automatically so there's still an audit trail on the row.
router.post('/individual/section', requireRole('admin', 'coordinator', 'accountant'), validate(postSectionIndividualSchema, 'body'), async (req, res, next) => {
    const { entries, statuses = [] } = req.body;
    const academicYear = getAcademicYear(req);
    if (!academicYear) return res.status(400).json({ error: 'academic_year is required.' });
    if (!Array.isArray(entries)) return res.status(400).json({ error: 'entries must be an array.' });

    try {
        const statusPromises = Array.isArray(statuses) ? statuses.map(s => {
            if (!s.student_id) return Promise.resolve();
            return db.query(`
                INSERT INTO student_day_boarder_status
                    (student_id, academic_year_id, is_day_boarder)
                VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    is_day_boarder = VALUES(is_day_boarder),
                    updated_at = CURRENT_TIMESTAMP
            `, [s.student_id, academicYear, s.is_day_boarder ? 1 : 0]);
        }) : [];

        const entryPromises = (Array.isArray(entries) ? entries : []).map(e => {
            const { student_id, fee_item_id, amount } = e;
            if (!student_id || !fee_item_id) return Promise.resolve();
            return db.query(`
                INSERT INTO student_fee_mappings
                    (student_id, fee_item_id, academic_year_id, amount, is_waived, reason)
                VALUES (?, ?, ?, ?, 0, ?)
                ON DUPLICATE KEY UPDATE
                    amount = VALUES(amount),
                    is_waived = 0,
                    reason = VALUES(reason),
                    updated_at = CURRENT_TIMESTAMP
            `, [student_id, fee_item_id, academicYear, Number(amount) || 0, 'Set via Record tool']);
        });

        await Promise.all([...statusPromises, ...entryPromises]);
        res.json({ message: 'Section fee overrides saved successfully.' });
    } catch (error) {
        console.error('Error saving section fee assignment:', error);
        res.status(500).json({ error: 'Failed to save section fee overrides.' });
    }
});

// POST /api/fee-mappings/miscellaneous/class-rules
// Miscellaneous class defaults are separate from Class Rules.
router.post('/miscellaneous/class-rules', requireRole('admin', 'coordinator', 'accountant'), validate(postMiscClassRulesSchema, 'body'), async (req, res, next) => {
    const { class_id, academic_year, mappings } = req.body;
    if (!class_id || !academic_year || !Array.isArray(mappings)) {
        return res.status(400).json({ error: 'class_id, academic_year, and mappings are required.' });
    }
    try {
        await Promise.all(mappings.map(mapping => db.query(`
            INSERT INTO miscellaneous_class_fee_mappings
                (class_id, fee_item_id, amount, academic_year_id)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                amount = VALUES(amount), updated_at = CURRENT_TIMESTAMP
        `, [class_id, mapping.fee_item_id, Number(mapping.amount) || 0, academic_year])));
        res.json({ message: 'Miscellaneous class defaults saved successfully.' });
    } catch (error) {
        console.error('Error saving miscellaneous class defaults:', error);
        res.status(500).json({ error: 'Failed to save miscellaneous class defaults.' });
    }
});

// DELETE /api/fee-mappings/individual/all
// Clear all overrides for a given academic year
router.delete('/individual/all', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
    const academicYear = getAcademicYear(req);
    if (!academicYear) return res.status(400).json({ error: 'academic_year is required.' });
    try {
        await db.query('DELETE FROM student_fee_mappings WHERE academic_year_id = ?', [academicYear]);
        res.json({ message: 'All student fee overrides cleared successfully.' });
    } catch (error) {
        console.error('Error clearing all student fee overrides:', error);
        res.status(500).json({ error: 'Failed to clear overrides.' });
    }
});

// GET /api/fee-mappings/individual/:studentId?academic_year=
// Merged view: the student's class defaults + any existing overrides.
router.get('/individual/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
    const { studentId } = req.params;
    const academicYear = getAcademicYear(req);
    if (!academicYear) {
        return res.status(400).json({ error: 'academic_year is required.' });
    }
    try {
        const [[studentRow]] = await db.query(
            `SELECT s.id, s.first_name, s.middle_name, s.last_name, s.roll_no, s.class_id,
                    c.name AS class_name, sec.name AS section_name
             FROM students s
             LEFT JOIN classes c ON s.class_id = c.id
             LEFT JOIN sections sec ON s.section_id = sec.id
             WHERE s.id = ?`,
            [studentId]
        );
        if (!studentRow) return res.status(404).json({ error: 'Student not found.' });

        const student = {
            id: studentRow.id,
            name: [studentRow.first_name, studentRow.middle_name, studentRow.last_name].filter(Boolean).join(' '),
            roll_no: studentRow.roll_no,
            class_id: studentRow.class_id,
            class_name: studentRow.class_name,
            section_name: studentRow.section_name
        };

        // Class defaults for this student's class
        const [classDefaults] = await db.query(
            `SELECT fi.id AS fee_item_id, fi.fee_head_name AS name, fi.is_extra_fee, fi.selected_months,
                    cfm.amount AS class_amount
             FROM fee_items fi
             LEFT JOIN class_fee_mappings cfm
                    ON cfm.fee_item_id = fi.id
                   AND cfm.class_id = ?
                   AND cfm.academic_year_id = ?
             WHERE fi.is_active = 1
             ORDER BY fi.order_no ASC, fi.id ASC`,
            [student.class_id, academicYear]
        );

        // Existing overrides for this student
        const [overrides] = await db.query(
            `SELECT fee_item_id, amount, is_waived, reason
             FROM student_fee_mappings
             WHERE student_id = ? AND academic_year_id = ?`,
            [studentId, academicYear]
        );
        const overrideMap = {};
        overrides.forEach(o => { overrideMap[o.fee_item_id] = o; });

        // Show every active fee item, regardless of whether the class already
        // has a nonzero default — a class that hasn't been priced yet in
        // Class Rules should still allow an individual override/extra fee here.
        const feeItems = classDefaults.map(fi => {
            let monthsList = [];
            if (fi.selected_months) {
                try {
                    const parsed = typeof fi.selected_months === 'string' ? JSON.parse(fi.selected_months) : fi.selected_months;
                    if (Array.isArray(parsed)) {
                        monthsList = parsed;
                    }
                } catch (e) {}
            }
            const monthStr = monthsList.length > 0 ? monthsList.map(m => m.charAt(0).toUpperCase() + m.slice(1)).join(', ') : 'Every Month';

            return {
                fee_item_id: fi.fee_item_id,
                name: fi.name,
                class_amount: fi.class_amount !== null ? Number(fi.class_amount) : 0,
                is_extra_fee: Boolean(fi.is_extra_fee),
                month: monthStr,
                is_mapped: fi.class_amount !== null,
                override: overrideMap[fi.fee_item_id]
                    ? {
                        amount: Number(overrideMap[fi.fee_item_id].amount),
                        is_waived: Boolean(overrideMap[fi.fee_item_id].is_waived),
                        reason: overrideMap[fi.fee_item_id].reason || ''
                    }
                    : null
            };
        }).filter(fi => fi.is_mapped || fi.override !== null);

        res.json({ student, feeItems });
    } catch (error) {
        console.error('Error fetching individual fee assignment:', error);
        res.status(500).json({ error: 'Failed to fetch student fee data.' });
    }
});

// POST /api/fee-mappings/individual/:studentId
// Body: { academic_year, overrides: [{ fee_item_id, amount, is_waived, reason }, ...] }
// A row with no amount, no waive, and no reason removes the override (reverts to class default).
router.post('/individual/:studentId', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(postStudentIndividualSchema, 'body'), async (req, res, next) => {
    const { studentId } = req.params;
    const { overrides } = req.body;
    const academicYear = getAcademicYear(req);

    if (!academicYear) {
        return res.status(400).json({ error: 'academic_year is required.' });
    }
    if (!Array.isArray(overrides)) {
        return res.status(400).json({ error: 'overrides must be an array.' });
    }

    // A changed amount or a waive both count as "this student is being charged
    // differently from their class" — that needs a reason on record.
    for (const o of overrides) {
        if ((o.is_waived || o.amount !== undefined) && !o.remove && !o.reason?.trim()) {
            return res.status(400).json({
                error: `A reason is required when overriding or waiving fee item ${o.fee_item_id}.`
            });
        }
    }

    try {
        const promises = overrides.map(o => {
            const { fee_item_id, amount, is_waived, reason, remove } = o;
            if (!fee_item_id) return Promise.resolve();

            if (remove) {
                return db.query(
                    'DELETE FROM student_fee_mappings WHERE student_id = ? AND fee_item_id = ? AND academic_year_id = ?',
                    [studentId, fee_item_id, academicYear]
                );
            }
            return db.query(`
                INSERT INTO student_fee_mappings
                    (student_id, fee_item_id, academic_year_id, amount, is_waived, reason)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    amount = VALUES(amount),
                    is_waived = VALUES(is_waived),
                    reason = VALUES(reason),
                    updated_at = CURRENT_TIMESTAMP
            `, [studentId, fee_item_id, academicYear, Number(amount) || 0, is_waived ? 1 : 0, reason.trim()]);
        });

        await Promise.all(promises);
        res.json({ message: 'Student fee overrides saved successfully.' });
    } catch (error) {
        console.error('Error saving individual fee assignment:', error);
        res.status(500).json({ error: 'Failed to save student fee overrides.' });
    }
});

// DELETE /api/fee-mappings/individual/:studentId/:feeItemId?academic_year=
// Removes a single override, reverting that fee item back to the class default.
router.delete('/individual/:studentId/:feeItemId', requireRole('admin', 'coordinator', 'accountant'), validate(studentAndFeeParamSchema, 'params'), validate(academicYearQuerySchema, 'query'), async (req, res, next) => {
    const { studentId, feeItemId } = req.params;
    const academicYear = getAcademicYear(req);
    if (!academicYear) {
        return res.status(400).json({ error: 'academic_year is required.' });
    }
    try {
        await db.query(
            'DELETE FROM student_fee_mappings WHERE student_id = ? AND fee_item_id = ? AND academic_year_id = ?',
            [studentId, feeItemId, academicYear]
        );
        res.json({ message: 'Override removed successfully.' });
    } catch (error) {
        console.error('Error removing fee override:', error);
        res.status(500).json({ error: 'Failed to remove override.' });
    }
});

module.exports = router;