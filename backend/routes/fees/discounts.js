const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// Zod Validation Schemas
// ==========================================

const idParamSchema = z.object({
  id: z.string().regex(/^\d+$/, 'Invalid discount ID').transform(Number)
});

const studentIdParamSchema = z.object({
  studentId: z.string().regex(/^\d+$/, 'Invalid student ID').transform(Number)
});

const reportQuerySchema = z.object({
  class_id: z.string().optional(),
  section_id: z.string().optional(),
  discount_id: z.string().optional(),
  academic_year_id: z.string().min(1, 'academic_year_id is required.')
});

const studentAssignmentsQuerySchema = z.object({
  class_id: z.string().min(1, 'class_id is required.'),
  section_id: z.string().optional(),
  academic_year_id: z.string().min(1, 'academic_year_id is required.')
});

const putStudentAssignmentsSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  academic_year_id: z.union([z.string(), z.number()]).transform(String),
  assignments: z.record(z.string(), z.array(z.object({
    discount_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    remarks: z.string().optional().nullable()
  })))
});

const effectiveDiscountQuerySchema = z.object({
  academic_year_id: z.string().min(1, 'academic_year_id is required.')
});

const studentOverridesBodySchema = z.object({
  academic_year_id: z.union([z.string(), z.number()]).transform(String),
  overrides: z.array(z.object({
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    discount_percent: z.coerce.number().optional().default(0),
    discount_amount: z.coerce.number().optional().default(0),
    selected_months: z.union([z.array(z.string()), z.string()]).optional().nullable(),
    remarks: z.string().optional().nullable()
  }))
});

const discountMasterPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Discount name is required.'),
  code: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  is_active: z.union([z.boolean(), z.number()]).transform(Boolean).optional().default(true),
  fee_items: z.array(z.object({
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    discount_percent: z.coerce.number().optional().default(0),
    discount_amount: z.coerce.number().optional().default(0),
    custom_month: z.string().optional().nullable(),
    custom_months: z.union([z.array(z.string()), z.string()]).optional().nullable()
  })).min(1, 'Select at least one fee item for this discount.')
});

// GET /api/discounts
// Returns all discounts along with their fee items
router.get('/', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
    try {
        const [discounts] = await db.query(
            'SELECT id, name, description, code, is_active FROM fee_discount_master ORDER BY name ASC'
        );
        
        const [items] = await db.query('SELECT discount_id, fee_item_id, discount_percent, discount_amount, custom_month FROM fee_discount_items');

        const itemsMap = {};
        items.forEach(i => {
            if (!itemsMap[i.discount_id]) itemsMap[i.discount_id] = [];
            itemsMap[i.discount_id].push({
                fee_item_id: i.fee_item_id,
                discount_percent: i.discount_percent,
                discount_amount: i.discount_amount,
                custom_month: i.custom_month,
                custom_months: i.custom_months
            });
        });

        const result = discounts.map(d => ({ 
            ...d, 
            is_active: d.is_active === 1,
            fee_items: itemsMap[d.id] || [] 
        }));
        
        res.json(result);
    } catch (error) {
        console.error('Error fetching discounts:', error);
        next(error);
    }
});

// GET /api/discounts/discount-report
router.get('/discount-report', requireRole('admin', 'coordinator', 'accountant'), validate(reportQuerySchema, 'query'), async (req, res, next) => {
    const { class_id, section_id, discount_id, academic_year_id: academicYearId } = req.query;
    try {
        let query = `
            SELECT 
                s.id as student_id,
                s.roll_no,
                s.registration_no,
                CONCAT_WS(' ', s.first_name, s.middle_name, s.last_name) as student_name,
                c.name as class_name,
                sec.name as section_name,
                dm.name as discount_name,
                fi.fee_head_name as fee_item_name,
                fdi.discount_percent,
                fdi.discount_amount,
                COALESCE(cfm.amount, 0) as original_amount,
                fdi.custom_month,
                fdi.custom_months
            FROM students s
            JOIN classes c ON s.class_id = c.id
            LEFT JOIN sections sec ON s.section_id = sec.id
            JOIN fee_discount_student_assignments dsa ON s.id = dsa.student_id AND dsa.academic_year_id = ?
            JOIN fee_discount_master dm ON dsa.discount_id = dm.id
            JOIN fee_discount_items fdi ON dm.id = fdi.discount_id
            JOIN fee_items fi ON fdi.fee_item_id = fi.id
            LEFT JOIN class_fee_mappings cfm ON cfm.class_id = s.class_id AND cfm.fee_item_id = fi.id AND cfm.academic_year_id = ?
            WHERE s.status = 'active'
        `;
        const params = [academicYearId, academicYearId];

        if (class_id) {
            query += ' AND s.class_id = ?';
            params.push(class_id);
        }
        if (section_id) {
            query += ' AND s.section_id = ?';
            params.push(section_id);
        }
        if (discount_id) {
            query += ' AND dm.id = ?';
            params.push(discount_id);
        }

        query += ' ORDER BY c.id ASC, sec.id ASC, CAST(s.roll_no AS UNSIGNED) ASC, s.id ASC, fi.id ASC';

        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching discount report:', error);
        next(error);
    }
});

// GET /api/discounts/student-assignments?class_id=&section_id=&academic_year_id=
router.get('/student-assignments', requireRole('admin', 'coordinator', 'accountant'), validate(studentAssignmentsQuerySchema, 'query'), async (req, res, next) => {
    const { class_id: classId, section_id: sectionId, academic_year_id: academicYearId } = req.query;
    try {
        const params = [classId];
        let studentQuery = `SELECT id FROM students WHERE class_id = ? AND status = 'active'`;
        if (sectionId && sectionId !== 'null' && sectionId !== 'undefined') {
            studentQuery += ' AND section_id = ?';
            params.push(sectionId);
        }
        const [students] = await db.query(studentQuery, params);
        const ids = students.map(student => student.id);
        if (!ids.length) return res.json({ assignments: {} });
        const [rows] = await db.query(
            `SELECT student_id, discount_id, remarks
             FROM fee_discount_student_assignments
             WHERE academic_year_id = ? AND student_id IN (?)`,
            [academicYearId, ids]
        );
        const assignments = {};
        rows.forEach(row => {
            if (!assignments[row.student_id]) assignments[row.student_id] = [];
            assignments[row.student_id].push({ discount_id: row.discount_id, remarks: row.remarks || '' });
        });
        res.json({ assignments });
    } catch (error) {
        console.error('Error fetching student discount assignments:', error);
        next(error);
    }
});

// PUT /api/discounts/student-assignments
// Replaces assignments for the selected class/section in one transaction.
router.put('/student-assignments', requireRole('admin', 'coordinator', 'accountant'), validate(putStudentAssignmentsSchema, 'body'), async (req, res, next) => {
    const { class_id: classId, section_id: sectionId, academic_year_id: academicYearId, assignments } = req.body;
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const params = [classId];
        let studentQuery = `SELECT id FROM students WHERE class_id = ? AND status = 'active'`;
        if (sectionId && sectionId !== 'null' && sectionId !== 'undefined') {
            studentQuery += ' AND section_id = ?';
            params.push(sectionId);
        }
        const [students] = await connection.query(studentQuery, params);
        const studentIds = new Set(students.map(student => Number(student.id)));
        const ids = [...studentIds];
        if (ids.length) {
            await connection.query(
                'DELETE FROM fee_discount_student_assignments WHERE academic_year_id = ? AND student_id IN (?)',
                [academicYearId, ids]
            );
        }
        const values = [];
        Object.entries(assignments).forEach(([studentId, discountList]) => {
            if (!studentIds.has(Number(studentId)) || !Array.isArray(discountList)) return;
            discountList.forEach(item => {
                if (item?.discount_id) values.push([academicYearId, Number(studentId), Number(item.discount_id), item.remarks || null]);
            });
        });
        if (values.length) {
            await connection.query(
                `INSERT INTO fee_discount_student_assignments
                 (academic_year_id, student_id, discount_id, remarks) VALUES ?`,
                [values]
            );
        }
        await connection.commit();
        res.json({ message: 'Student discount assignments saved successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error saving student discount assignments:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// GET /api/discounts/student/:studentId/effective?academic_year_id=
// Returns the year-scoped master assignments and fee-item overrides used by
// Student Wise Setup.
router.get('/student/:studentId/effective', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(effectiveDiscountQuerySchema, 'query'), async (req, res, next) => {
    const { studentId } = req.params;
    const { academic_year_id: academicYearId } = req.query;
    try {
        const [assignments] = await db.query(
            `SELECT a.discount_id, a.remarks, d.name AS discount_name
             FROM fee_discount_student_assignments a
             JOIN fee_discount_master d ON d.id = a.discount_id
             WHERE a.student_id = ? AND a.academic_year_id = ? AND d.is_active = 1
             ORDER BY d.name ASC`,
            [studentId, academicYearId]
        );
        const [overrides] = await db.query(
            `SELECT fee_item_id, discount_percent, discount_amount, selected_months, remarks
             FROM fee_discount_student_overrides
             WHERE student_id = ? AND academic_year_id = ?`,
            [studentId, academicYearId]
        );

        res.json({ assignments, overrides });
    } catch (error) {
        console.error('Error fetching effective student discounts:', error);
        next(error);
    }
});

// PUT /api/discounts/student/:studentId/overrides
// Stores one effective student-level fee-item override per item and year.
router.put('/student/:studentId/overrides', requireRole('admin', 'coordinator', 'accountant'), validate(studentIdParamSchema, 'params'), validate(studentOverridesBodySchema, 'body'), async (req, res, next) => {
    const { studentId } = req.params;
    const { academic_year_id: academicYearId, overrides } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        await connection.query(
            'DELETE FROM fee_discount_student_overrides WHERE student_id = ? AND academic_year_id = ?',
            [studentId, academicYearId]
        );

        const values = overrides
            .filter(item => item && item.fee_item_id)
            .map(item => [
                studentId,
                academicYearId,
                item.fee_item_id,
                Number(item.discount_percent) || 0,
                Number(item.discount_amount) || 0,
                JSON.stringify(Array.isArray(item.selected_months) ? item.selected_months : []),
                item.remarks || null
            ]);

        if (values.length) {
            await connection.query(
                `INSERT INTO fee_discount_student_overrides
                 (student_id, academic_year_id, fee_item_id, discount_percent, discount_amount, selected_months, remarks)
                 VALUES ?`,
                [values]
            );
        }

        await connection.commit();
        res.json({ message: 'Student discount overrides saved successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error saving student discount overrides:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// GET /api/discounts/:id
router.get('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
    const { id } = req.params;
    try {
        const [[discount]] = await db.query(
            'SELECT id, name, description, code, is_active FROM fee_discount_master WHERE id = ?',
            [id]
        );
        if (!discount) return res.status(404).json({ error: 'Discount not found.' });

        const [items] = await db.query('SELECT fee_item_id, discount_percent, discount_amount, custom_month, custom_months FROM fee_discount_items WHERE discount_id = ?', [id]);
        
        res.json({ 
            ...discount, 
            is_active: discount.is_active === 1,
            fee_items: items 
        });
    } catch (error) {
        console.error('Error fetching discount:', error);
        next(error);
    }
});

// POST /api/discounts
// Body: { name, code, description, is_active, fee_items: [{ fee_item_id, discount_percent, discount_amount }] }
router.post('/', requireRole('admin', 'coordinator', 'accountant'), validate(discountMasterPayloadSchema, 'body'), async (req, res, next) => {
    const { name, code, description, is_active, fee_items } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [result] = await connection.query(
            'INSERT INTO fee_discount_master (name, code, description, is_active) VALUES (?, ?, ?, ?)',
            [name.trim(), code || null, description || null, is_active ? 1 : 0]
        );
        const discountId = result.insertId;

        const values = fee_items.map(fi => [
            discountId, 
            fi.fee_item_id, 
            fi.discount_percent || 0, 
            fi.discount_amount || 0, 
            fi.custom_month || null,
            JSON.stringify(Array.isArray(fi.custom_months) ? fi.custom_months : [])
        ]);
        
        await connection.query('INSERT INTO fee_discount_items (discount_id, fee_item_id, discount_percent, discount_amount, custom_month, custom_months) VALUES ?', [values]);

        await connection.commit();
        res.json({ id: discountId, message: 'Discount created successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error creating discount:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// PUT /api/discounts/:id
router.put('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), validate(discountMasterPayloadSchema, 'body'), async (req, res, next) => {
    const { id } = req.params;
    const { name, code, description, is_active, fee_items } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        await connection.query(
            'UPDATE fee_discount_master SET name = ?, code = ?, description = ?, is_active = ? WHERE id = ?',
            [name.trim(), code || null, description || null, is_active ? 1 : 0, id]
        );

        // Replace items
        await connection.query('DELETE FROM fee_discount_items WHERE discount_id = ?', [id]);
        
        const values = fee_items.map(fi => [
            id, 
            fi.fee_item_id, 
            fi.discount_percent || 0, 
            fi.discount_amount || 0, 
            fi.custom_month || null,
            JSON.stringify(Array.isArray(fi.custom_months) ? fi.custom_months : [])
        ]);
        await connection.query('INSERT INTO fee_discount_items (discount_id, fee_item_id, discount_percent, discount_amount, custom_month, custom_months) VALUES ?', [values]);

        await connection.commit();
        res.json({ message: 'Discount updated successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error updating discount:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// DELETE /api/discounts/:id
router.delete('/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM fee_discount_master WHERE id = ?', [id]);
        res.json({ message: 'Discount deleted successfully.' });
    } catch (error) {
        console.error('Error deleting discount:', error);
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ error: 'Cannot delete this discount because it is already assigned to students.' });
        }
        next(error);
    }
});

module.exports = router;
