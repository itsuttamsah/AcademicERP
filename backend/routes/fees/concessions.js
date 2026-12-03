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
  id: z.string().regex(/^\d+$/, 'Invalid category or application ID').transform(Number)
});

const waiverCategoryPayloadSchema = z.object({
  name: z.string().trim().min(1, 'Waiver name is required.'),
  code: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  is_active: z.union([z.boolean(), z.number()]).transform(Boolean).optional().default(true),
  allowed_items: z.array(z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])).optional().default([])
});

const applicationsQuerySchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  student_id: z.string().optional()
});

const waiverApplicationPayloadSchema = z.object({
  student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  category_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional(),
  waiver_type: z.enum(['percentage', 'amount']).optional(),
  waiver_value: z.coerce.number().optional(),
  items: z.array(z.object({
    fee_item_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    waiver_type: z.enum(['percentage', 'amount']),
    waiver_value: z.coerce.number(),
    applied_month: z.union([z.number(), z.string()]).optional().nullable(),
    effective_from_month: z.union([z.number(), z.string()]).optional().nullable(),
    effective_to_month: z.union([z.number(), z.string()]).optional().nullable()
  })).optional(),
  adjustment_type: z.string().optional().default('concession'),
  academic_year: z.string().optional(),
  applied_month: z.union([z.number(), z.string()]).optional().nullable(),
  effective_from_month: z.union([z.number(), z.string()]).optional().nullable(),
  effective_to_month: z.union([z.number(), z.string()]).optional().nullable(),
  bill_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  remarks: z.string().optional().nullable()
});

const updateApplicationStatusSchema = z.object({
  status: z.enum(['pending', 'approved', 'rejected'])
});

const concessionReportQuerySchema = z.object({
  class_id: z.string().optional(),
  section_id: z.string().optional(),
  category_id: z.string().optional()
});

// ==========================================
// Waiver Categories Master
// ==========================================

// GET /api/concessions/categories
router.get('/categories', requireRole('admin', 'coordinator', 'accountant'), async (req, res, next) => {
    try {
        const [categories] = await db.query('SELECT * FROM fee_waiver_categories ORDER BY id ASC');
        
        // Fetch allowed fee items for all categories
        const [allowedItems] = await db.query('SELECT category_id, fee_item_id FROM fee_waiver_allowed_items');
        
        // Map items to categories
        const mappedCategories = categories.map(cat => {
            return {
                ...cat,
                is_active: cat.is_active === 1,
                allowed_items: allowedItems.filter(item => item.category_id === cat.id).map(item => item.fee_item_id)
            };
        });
        
        res.json(mappedCategories);
    } catch (error) {
        console.error('Error fetching waiver categories:', error);
        next(error);
    }
});

// POST /api/concessions/categories
router.post('/categories', requireRole('admin', 'coordinator', 'accountant'), validate(waiverCategoryPayloadSchema, 'body'), async (req, res, next) => {
    const { name, code, description, is_active, allowed_items } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [result] = await connection.query(
            'INSERT INTO fee_waiver_categories (name, code, description, is_active) VALUES (?, ?, ?, ?)',
            [name.trim(), code || null, description || null, is_active ? 1 : 0]
        );
        const categoryId = result.insertId;

        if (Array.isArray(allowed_items) && allowed_items.length > 0) {
            const values = allowed_items.map(fee_item_id => [categoryId, fee_item_id]);
            await connection.query('INSERT INTO fee_waiver_allowed_items (category_id, fee_item_id) VALUES ?', [values]);
        }

        await connection.commit();
        res.json({ id: categoryId, message: 'Waiver category created successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error creating waiver category:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// PUT /api/concessions/categories/:id
router.put('/categories/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), validate(waiverCategoryPayloadSchema, 'body'), async (req, res, next) => {
    const { id } = req.params;
    const { name, code, description, is_active, allowed_items } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        await connection.query(
            'UPDATE fee_waiver_categories SET name = ?, code = ?, description = ?, is_active = ? WHERE id = ?',
            [name.trim(), code || null, description || null, is_active ? 1 : 0, id]
        );

        // Replace allowed items
        await connection.query('DELETE FROM fee_waiver_allowed_items WHERE category_id = ?', [id]);
        
        if (Array.isArray(allowed_items) && allowed_items.length > 0) {
            const values = allowed_items.map(fee_item_id => [id, fee_item_id]);
            await connection.query('INSERT INTO fee_waiver_allowed_items (category_id, fee_item_id) VALUES ?', [values]);
        }

        await connection.commit();
        res.json({ message: 'Waiver category updated successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error updating waiver category:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// DELETE /api/concessions/categories/:id
router.delete('/categories/:id', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), async (req, res, next) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM fee_waiver_categories WHERE id = ?', [id]);
        res.json({ message: 'Waiver category deleted successfully.' });
    } catch (error) {
        console.error('Error deleting waiver category:', error);
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ error: 'Cannot delete this category because it is already assigned to students.' });
        }
        next(error);
    }
});


// ==========================================
// Student Waiver Applications
// ==========================================

// GET /api/concessions/applications
router.get('/applications', requireRole('admin', 'coordinator', 'accountant'), validate(applicationsQuerySchema, 'query'), async (req, res, next) => {
    const { status, student_id } = req.query;
    try {
        let query = `
            SELECT 
                a.*,
                c.name AS category_name,
                f.fee_head_name AS fee_item_name,
                s.registration_no,
                s.roll_no,
                CONCAT(COALESCE(s.first_name,''), ' ', COALESCE(s.middle_name,''), ' ', COALESCE(s.last_name,'')) AS student_name,
                cls.name AS class_name,
                sec.name AS section_name
            FROM fee_waiver_applications a
            JOIN fee_waiver_categories c ON c.id = a.category_id
            JOIN fee_items f ON f.id = a.fee_item_id
            JOIN students s ON s.id = a.student_id
            LEFT JOIN classes cls ON cls.id = s.class_id
            LEFT JOIN sections sec ON sec.id = s.section_id
            WHERE 1=1
        `;
        const params = [];
        
        if (status) {
            query += ` AND a.status = ?`;
            params.push(status);
        }
        
        if (student_id) {
            query += ` AND a.student_id = ?`;
            params.push(student_id);
        }
        
        query += ` ORDER BY a.created_at DESC`;
        
        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching waiver applications:', error);
        next(error);
    }
});

// POST /api/concessions/applications
router.post('/applications', requireRole('admin', 'coordinator', 'accountant'), validate(waiverApplicationPayloadSchema, 'body'), async (req, res, next) => {
    const {
        student_id, category_id, fee_item_id, waiver_type, waiver_value, items,
        adjustment_type = 'concession', academic_year, applied_month,
        effective_from_month, effective_to_month, bill_id, remarks
    } = req.body;

    const adjustmentItems = Array.isArray(items) && items.length > 0
        ? items
        : [{ fee_item_id, waiver_type, waiver_value, applied_month, effective_from_month, effective_to_month }];

    if (!student_id || !category_id || !Array.isArray(adjustmentItems) || adjustmentItems.length === 0) {
        return res.status(400).json({ error: 'Missing required fields for waiver application.' });
    }

    if (!Array.isArray(items) && !['percentage', 'amount'].includes(waiver_type)) {
        return res.status(400).json({ error: 'waiver_type must be percentage or amount.' });
    }

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const insertedIds = [];
        for (const item of adjustmentItems) {
            const currentFeeItemId = item.fee_item_id || fee_item_id;
            const currentWaiverType = item.waiver_type || waiver_type;
            const currentWaiverValue = item.waiver_value ?? waiver_value;
            const currentAppliedMonth = item.applied_month ?? applied_month ?? null;
            const currentFromMonth = item.effective_from_month ?? effective_from_month ?? null;
            const currentToMonth = item.effective_to_month ?? effective_to_month ?? null;

            if (!currentFeeItemId || !currentWaiverType || currentWaiverValue === undefined) {
                continue;
            }

            const [result] = await connection.query(
                `INSERT INTO fee_waiver_applications
                 (student_id, category_id, fee_item_id, adjustment_type, waiver_type, waiver_value,
                  academic_year, applied_month, effective_from_month, effective_to_month, bill_id, remarks, created_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    student_id, category_id, currentFeeItemId, adjustment_type, currentWaiverType,
                    currentWaiverValue, academic_year || null, currentAppliedMonth, currentFromMonth,
                    currentToMonth, bill_id || null, remarks || null, req.user?.id || null
                ]
            );
            insertedIds.push(result.insertId);
        }

        if (insertedIds.length === 0) {
            await connection.rollback();
            return res.status(400).json({ error: 'No valid waiver items were provided.' });
        }

        await connection.commit();
        res.json({ id: insertedIds[0], inserted_ids: insertedIds, message: 'Waiver application(s) submitted successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error submitting waiver application:', error);
        next(error);
    } finally {
        connection.release();
    }
});

// PUT /api/concessions/applications/:id/status
router.put('/applications/:id/status', requireRole('admin', 'coordinator', 'accountant'), validate(idParamSchema, 'params'), validate(updateApplicationStatusSchema, 'body'), async (req, res, next) => {
    const { id } = req.params;
    const { status } = req.body;

    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();

        const [[application]] = await connection.query(
            `SELECT id, student_id, fee_item_id, adjustment_type, waiver_type, waiver_value,
                    bill_id, status, remarks
             FROM fee_waiver_applications WHERE id = ? FOR UPDATE`,
            [id]
        );
        if (!application) {
            await connection.rollback();
            return res.status(404).json({ error: 'Application not found.' });
        }
        if (application.status === 'approved' && status === 'approved') {
            await connection.rollback();
            return res.status(409).json({ error: 'This application is already approved.' });
        }

        if (status === 'approved') {
            if (application.adjustment_type === 'waiver') {
                const [[billItem]] = await connection.query(
                    `SELECT sb.id AS bill_id, sb.student_id, sbi.amount, sbi.net_amount
                     FROM student_bill_items sbi
                     JOIN student_bills sb ON sb.id = sbi.bill_id
                     WHERE sbi.bill_id = ? AND sbi.fee_item_id = ? AND sb.student_id = ?
                     LIMIT 1`,
                    [application.bill_id, application.fee_item_id, application.student_id]
                );
                if (!billItem) {
                    await connection.rollback();
                    return res.status(400).json({ error: 'The selected fee item was not found on the target bill.' });
                }

                const [[posted]] = await connection.query(
                    `SELECT COALESCE(SUM(amount), 0) AS amount
                     FROM fee_bill_adjustments
                     WHERE bill_id = ? AND fee_item_id = ? AND reversed_at IS NULL`,
                    [application.bill_id, application.fee_item_id]
                );
                const baseAmount = Number(billItem.net_amount ?? billItem.amount) || 0;
                const remainingAmount = Math.max(0, baseAmount - Number(posted.amount || 0));
                const requestedAmount = application.waiver_type === 'percentage'
                    ? baseAmount * Math.min(Number(application.waiver_value), 100) / 100
                    : Number(application.waiver_value);
                const postedAmount = Math.min(Math.max(0, requestedAmount), remainingAmount);
                if (postedAmount <= 0) {
                    await connection.rollback();
                    return res.status(400).json({ error: 'No remaining amount is available to waive on this bill item.' });
                }

                await connection.query(
                    `INSERT INTO fee_bill_adjustments
                     (bill_id, student_id, fee_item_id, application_id, adjustment_type, amount, reason, posted_by)
                     VALUES (?, ?, ?, ?, 'waiver', ?, ?, ?)`,
                    [application.bill_id, application.student_id, application.fee_item_id, id,
                        postedAmount, application.remarks || 'Approved bill waiver', req.user?.id || null]
                );
                await connection.query(
                    `UPDATE student_bills
                     SET discount_amount = discount_amount + ?,
                         net_payable = GREATEST(0, net_payable - ?)
                     WHERE id = ?`,
                    [postedAmount, postedAmount, application.bill_id]
                );
            }

            await connection.query(
                `UPDATE fee_waiver_applications
                 SET status = ?, approved_by = ?, approved_at = CURRENT_TIMESTAMP,
                     rejected_at = NULL
                 WHERE id = ?`,
                [status, req.user?.id || null, id]
            );
        } else if (status === 'rejected') {
            await connection.query(
                `UPDATE fee_waiver_applications
                 SET status = ?, rejected_at = CURRENT_TIMESTAMP
                 WHERE id = ?`,
                [status, id]
            );
        } else {
            await connection.query('UPDATE fee_waiver_applications SET status = ? WHERE id = ?', [status, id]);
        }
        await connection.commit();
        res.json({ message: `Waiver application ${status} successfully.` });
    } catch (error) {
        await connection.rollback();
        console.error('Error updating waiver status:', error);
        next(error);
    } finally {
        connection.release();
    }
});


// ==========================================
// Concession / Waiver Report
// ==========================================

// GET /api/concessions/report
router.get('/report', requireRole('admin', 'coordinator', 'accountant'), validate(concessionReportQuerySchema, 'query'), async (req, res, next) => {
    const { class_id, section_id, category_id } = req.query;
    try {
        let query = `
            SELECT 
                a.*,
                c.name AS category_name,
                c.code AS category_code,
                f.fee_head_name AS fee_item_name,
                s.registration_no,
                s.roll_no,
                CONCAT(COALESCE(s.first_name,''), ' ', COALESCE(s.middle_name,''), ' ', COALESCE(s.last_name,'')) AS student_name,
                cls.name AS class_name,
                sec.name AS section_name
            FROM fee_waiver_applications a
            JOIN fee_waiver_categories c ON c.id = a.category_id
            JOIN fee_items f ON f.id = a.fee_item_id
            JOIN students s ON s.id = a.student_id
            LEFT JOIN classes cls ON cls.id = s.class_id
            LEFT JOIN sections sec ON sec.id = s.section_id
            WHERE a.status = 'approved'
        `;
        const params = [];
        
        if (class_id) {
            query += ` AND s.class_id = ?`;
            params.push(class_id);
        }
        
        if (section_id && section_id !== 'null' && section_id !== 'undefined' && section_id !== '') {
            query += ` AND s.section_id = ?`;
            params.push(section_id);
        }
        
        if (category_id && category_id !== 'null' && category_id !== 'undefined' && category_id !== '') {
            query += ` AND a.category_id = ?`;
            params.push(category_id);
        }
        
        query += ` ORDER BY cls.name ASC, sec.name ASC, s.roll_no ASC`;
        
        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching concession report:', error);
        next(error);
    }
});

module.exports = router;
