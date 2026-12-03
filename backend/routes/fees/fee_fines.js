const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const { z } = require('zod');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');
const VALID_FINE_TYPES = new Set(['Flat', 'PerDay', 'Percentage']);

function validateFineRule(fine_type, amount) {
    const numericAmount = Number(amount);
    if (!VALID_FINE_TYPES.has(fine_type) || !Number.isFinite(numericAmount) || numericAmount <= 0) {
        return 'Fine type must be valid and amount must be greater than zero.';
    }
    if (fine_type === 'Percentage' && numericAmount > 100) {
        return 'Percentage fine must be between 0 and 100.';
    }
    return null;
}

// ==========================================
// Fine Master CRUD
// ==========================================

// GET /api/fee-fines/master
router.get('/master', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM fee_fine_master ORDER BY id ASC');
        const mapped = rows.map(r => ({
            ...r,
            is_active: r.is_active === 1
        }));
        res.json(mapped);
    } catch (error) {
        console.error('Error fetching fine master:', error);
        res.status(500).json({ error: 'Failed to fetch fine master.' });
    }
});

// POST /api/fee-fines/master
router.post('/master', requireRole('admin', 'coordinator', 'accountant'), validate(z.object({
  name: z.string().trim().min(1),
  fine_type: z.enum(['Flat', 'PerDay', 'Percentage']),
  amount: z.coerce.number().positive(),
  is_active: z.boolean().optional()
})), async (req, res) => {
    const { name, fine_type, amount, is_active } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Fine name is required.' });
    const validationError = validateFineRule(fine_type, amount);
    if (validationError) {
        return res.status(400).json({ error: validationError });
    }

    try {
        const [result] = await db.query(
            'INSERT INTO fee_fine_master (name, fine_type, amount, is_active) VALUES (?, ?, ?, ?)',
            [name.trim(), fine_type, Number(amount), is_active ? 1 : 0]
        );
        res.json({ id: result.insertId, message: 'Fine rule created successfully.' });
    } catch (error) {
        console.error('Error creating fine rule:', error);
        res.status(500).json({ error: 'Failed to create fine rule.' });
    }
});

// PUT /api/fee-fines/master/:id
router.put('/master/:id', requireRole('admin', 'coordinator', 'accountant'), validate(z.object({
  name: z.string().trim().min(1),
  fine_type: z.enum(['Flat', 'PerDay', 'Percentage']),
  amount: z.coerce.number().positive(),
  is_active: z.boolean().optional()
})), async (req, res) => {
    const { id } = req.params;
    const { name, fine_type, amount, is_active } = req.body;
    if (!name?.trim()) return res.status(400).json({ error: 'Fine name is required.' });
    const validationError = validateFineRule(fine_type, amount);
    if (validationError) {
        return res.status(400).json({ error: validationError });
    }

    try {
        await db.query(
            'UPDATE fee_fine_master SET name = ?, fine_type = ?, amount = ?, is_active = ? WHERE id = ?',
            [name.trim(), fine_type, Number(amount), is_active ? 1 : 0, id]
        );
        res.json({ message: 'Fine rule updated successfully.' });
    } catch (error) {
        console.error('Error updating fine rule:', error);
        res.status(500).json({ error: 'Failed to update fine rule.' });
    }
});

// DELETE /api/fee-fines/master/:id
router.delete('/master/:id', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const { id } = req.params;
    try {
        await db.query('DELETE FROM fee_fine_master WHERE id = ?', [id]);
        res.json({ message: 'Fine rule deleted successfully.' });
    } catch (error) {
        console.error('Error deleting fine rule:', error);
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({ error: 'Cannot delete fine rule because it is already assigned to students.' });
        }
        res.status(500).json({ error: 'Failed to delete fine rule.' });
    }
});

// ==========================================
// Student Fines allocation
// ==========================================

// GET /api/fee-fines/student-fines
router.get('/student-fines', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const { student_id, academic_year } = req.query;
    try {
        let query = `
            SELECT sf.*, fm.name AS fine_name, fm.fine_type
            FROM fee_student_fines sf
            JOIN fee_fine_master fm ON fm.id = sf.fine_id
            WHERE 1=1
        `;
        const params = [];
        if (student_id) {
            query += ' AND sf.student_id = ?';
            params.push(student_id);
        }
        if (academic_year) {
            query += ' AND (sf.academic_year = ? OR sf.academic_year IS NULL)';
            params.push(academic_year);
        }
        query += ' ORDER BY sf.applied_date DESC';
        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching student fines:', error);
        res.status(500).json({ error: 'Failed to fetch student fines.' });
    }
});

// POST /api/fee-fines/student-fines
router.post('/student-fines', requireRole('admin', 'coordinator', 'accountant'), validate(z.object({
  student_id: z.coerce.number().int().positive(),
  fine_id: z.coerce.number().int().positive(),
  amount: z.coerce.number().optional(),
  days_count: z.coerce.number().int().optional(),
  base_amount: z.coerce.number().optional(),
  academic_year: z.string().optional().nullable(),
  applied_date: z.string().optional(),
  remarks: z.string().optional().nullable()
})), async (req, res) => {
    const { student_id, fine_id, amount, days_count, base_amount, academic_year, applied_date, remarks } = req.body;
    if (!student_id || !fine_id || !applied_date) {
        return res.status(400).json({ error: 'Missing required fields.' });
    }

    try {
        const [[fineRule]] = await db.query(
            'SELECT fine_type, amount AS rule_amount FROM fee_fine_master WHERE id = ? AND is_active = 1',
            [fine_id]
        );
        if (!fineRule) return res.status(400).json({ error: 'The selected fine rule is inactive or does not exist.' });

        const ruleAmount = Number(fineRule.rule_amount);
        const enteredAmount = Number(amount);
        const dayCount = Number(days_count);
        const baseAmount = Number(base_amount);
        let calculatedAmount;

        if (fineRule.fine_type === 'PerDay') {
            if (!Number.isInteger(dayCount) || dayCount <= 0) return res.status(400).json({ error: 'Days count must be a positive whole number for a per-day fine.' });
            calculatedAmount = ruleAmount * dayCount;
        } else if (fineRule.fine_type === 'Percentage') {
            if (!Number.isFinite(baseAmount) || baseAmount <= 0) return res.status(400).json({ error: 'Base amount must be greater than zero for a percentage fine.' });
            calculatedAmount = baseAmount * ruleAmount / 100;
        } else {
            calculatedAmount = Number.isFinite(enteredAmount) && enteredAmount > 0 ? enteredAmount : ruleAmount;
        }

        if (!Number.isFinite(calculatedAmount) || calculatedAmount <= 0) return res.status(400).json({ error: 'Calculated fine amount must be greater than zero.' });
        await db.query(
            `INSERT INTO fee_student_fines
             (student_id, fine_id, academic_year, amount, days_count, base_amount, applied_date, remarks, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'unpaid')`,
            [student_id, fine_id, academic_year || null, calculatedAmount,
                fineRule.fine_type === 'PerDay' ? dayCount : null,
                fineRule.fine_type === 'Percentage' ? baseAmount : null,
                applied_date, remarks || null]
        );
        res.json({ message: 'Fine applied to student successfully.' });
    } catch (error) {
        console.error('Error applying fine:', error);
        res.status(500).json({ error: 'Failed to apply fine.' });
    }
});

// PUT /api/fee-fines/student-fines/:id/status
router.put('/student-fines/:id/status', requireRole('admin', 'coordinator', 'accountant'), validate(z.object({
  status: z.enum(['unpaid', 'paid', 'waived'])
})), async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['unpaid', 'paid', 'waived'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status value.' });
    }

    try {
        await db.query(
            `UPDATE fee_student_fines
             SET status = ?,
                 paid_at = CASE WHEN ? = 'paid' THEN CURRENT_TIMESTAMP ELSE paid_at END,
                 waived_by = CASE WHEN ? = 'waived' THEN ? ELSE waived_by END,
                 waived_at = CASE WHEN ? = 'waived' THEN CURRENT_TIMESTAMP ELSE waived_at END
             WHERE id = ?`,
            [status, status, status, req.user?.id || null, status, id]
        );
        res.json({ message: `Fine marked as ${status}.` });
    } catch (error) {
        console.error('Error updating fine status:', error);
        res.status(500).json({ error: 'Failed to update fine status.' });
    }
});

// DELETE /api/fee-fines/student-fines/:id
router.delete('/student-fines/:id', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const { id } = req.params;
    try {
        const [[fine]] = await db.query('SELECT status FROM fee_student_fines WHERE id = ?', [id]);
        if (!fine) return res.status(404).json({ error: 'Fine record not found.' });
        if (fine.status !== 'unpaid') {
            return res.status(409).json({ error: 'Paid or waived fine records cannot be deleted.' });
        }
        await db.query('DELETE FROM fee_student_fines WHERE id = ? AND status = \'unpaid\'', [id]);
        res.json({ message: 'Fine record deleted successfully.' });
    } catch (error) {
        console.error('Error deleting student fine record:', error);
        res.status(500).json({ error: 'Failed to delete fine record.' });
    }
});

// ==========================================
// Fine Report
// ==========================================

// GET /api/fee-fines/report
router.get('/report', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const { class_id, section_id, fine_id, status, academic_year } = req.query;
    try {
        let query = `
            SELECT sf.*, fm.name AS fine_name, fm.fine_type,
                   s.registration_no, s.roll_no,
                   CONCAT(COALESCE(s.first_name,''), ' ', COALESCE(s.middle_name,''), ' ', COALESCE(s.last_name,'')) AS student_name,
                   c.name AS class_name, sec.name AS section_name
            FROM fee_student_fines sf
            JOIN fee_fine_master fm ON fm.id = sf.fine_id
            JOIN students s ON s.id = sf.student_id
            LEFT JOIN classes c ON c.id = s.class_id
            LEFT JOIN sections sec ON sec.id = s.section_id
            WHERE 1=1
        `;
        const params = [];

        if (class_id) {
            query += ' AND s.class_id = ?';
            params.push(class_id);
        }
        if (section_id && section_id !== 'null' && section_id !== 'undefined' && section_id !== '') {
            query += ' AND s.section_id = ?';
            params.push(section_id);
        }
        if (fine_id && fine_id !== 'null' && fine_id !== 'undefined' && fine_id !== '') {
            query += ' AND sf.fine_id = ?';
            params.push(fine_id);
        }
        if (status && status !== 'All') {
            query += ' AND sf.status = ?';
            params.push(status);
        }
        if (academic_year) {
            query += ' AND (sf.academic_year = ? OR sf.academic_year IS NULL)';
            params.push(academic_year);
        }

        query += ' ORDER BY c.name ASC, sec.name ASC, s.roll_no ASC';
        const [rows] = await db.query(query, params);
        res.json(rows);
    } catch (error) {
        console.error('Error fetching fine report:', error);
        res.status(500).json({ error: 'Failed to fetch fine report.' });
    }
});


// ==========================================
// Range-wise Fine Setup
// ==========================================

// GET /api/fee-fines/range-settings
router.get('/range-settings', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const [classes] = await db.query('SELECT id, name FROM classes ORDER BY id ASC');
        const [settings] = await db.query('SELECT r.*, fm.name AS fine_name FROM fee_range_fine_settings r LEFT JOIN fee_fine_master fm ON fm.id = r.fine_id');
        const [intervals] = await db.query('SELECT * FROM fee_range_fine_intervals ORDER BY days_from ASC');
        
        const mapped = classes.map(c => {
            const setting = settings.find(s => s.class_id === c.id) || {
                id: null,
                class_id: c.id,
                fine_id: null,
                fine_name: null,
                skip_days: 0,
                fine_basis: 'Amount',
                fine_frequency: 'Each Month',
                fine_value: 0.00,
                rebate_basis: 'Amount',
                rebate_frequency: 'Each Month',
                rebate_value: 0.00
            };
            const classIntervals = setting.id ? intervals.filter(i => i.setting_id === setting.id) : [];
            return {
                class_id: c.id,
                fine_id: setting.fine_id,
                fine_name: setting.fine_name || null,
                class_name: c.name,
                setting_id: setting.id,
                skip_days: setting.skip_days,
                fine_basis: setting.fine_basis,
                fine_frequency: setting.fine_frequency,
                fine_value: setting.fine_value,
                rebate_basis: setting.rebate_basis,
                rebate_frequency: setting.rebate_frequency,
                rebate_value: setting.rebate_value,
                ranges: classIntervals.map(i => ({
                    id: i.id,
                    days_from: i.days_from,
                    days_to: i.days_to,
                    amount: i.amount
                }))
            };
        });
        
        res.json(mapped);
    } catch (error) {
        console.error('Error fetching range settings:', error);
        res.status(500).json({ error: 'Failed to fetch range settings.' });
    }
});

// POST /api/fee-fines/range-settings
router.post('/range-settings', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const { settings } = req.body;
    if (!Array.isArray(settings)) {
        return res.status(400).json({ error: 'Invalid settings array.' });
    }
    
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        
        for (const row of settings) {
            const {
                class_id, skip_days, fine_basis, fine_frequency, fine_value,
                rebate_basis, rebate_frequency, rebate_value, fine_id, ranges
            } = row;
            
            // Insert or update setting
            const [existing] = await connection.query('SELECT id FROM fee_range_fine_settings WHERE class_id = ?', [class_id]);
            let settingId;
            
            if (!fine_id) return res.status(400).json({ error: `Select a Fine Master for class ${class_id}.` });
            if (!['Amount', 'Percentage'].includes(fine_basis) || !['Each Month', 'One Time'].includes(fine_frequency)) {
                return res.status(400).json({ error: 'Invalid range fine basis or frequency.' });
            }
            if (existing.length > 0) {
                settingId = existing[0].id;
                await connection.query(
                    `UPDATE fee_range_fine_settings 
                     SET fine_id = ?, skip_days = ?, fine_basis = ?, fine_frequency = ?, fine_value = ?,
                         rebate_basis = ?, rebate_frequency = ?, rebate_value = ?
                     WHERE id = ?`,
                    [fine_id, skip_days || 0, fine_basis, fine_frequency, fine_value || 0, rebate_basis, rebate_frequency, rebate_value || 0, settingId]
                );
            } else {
                const [insertRes] = await connection.query(
                    `INSERT INTO fee_range_fine_settings 
                     (class_id, fine_id, skip_days, fine_basis, fine_frequency, fine_value, rebate_basis, rebate_frequency, rebate_value)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [class_id, fine_id, skip_days || 0, fine_basis, fine_frequency, fine_value || 0, rebate_basis, rebate_frequency, rebate_value || 0]
                );
                settingId = insertRes.insertId;
            }
            
            // Clear and insert intervals
            await connection.query('DELETE FROM fee_range_fine_intervals WHERE setting_id = ?', [settingId]);
            if (Array.isArray(ranges) && ranges.length > 0) {
                const values = ranges
                    .filter(r => r.days_from !== '' && r.days_to !== '' && r.amount !== '')
                    .map(r => [settingId, Number(r.days_from), Number(r.days_to), Number(r.amount)])
                    .filter(r => r[1] >= 0 && r[2] >= r[1] && r[3] > 0);
                if (values.length > 0) {
                    await connection.query(
                        'INSERT INTO fee_range_fine_intervals (setting_id, days_from, days_to, amount) VALUES ?',
                        [values]
                    );
                }
            }
        }
        
        await connection.commit();
        res.json({ message: 'Range fine settings saved successfully.' });
    } catch (error) {
        await connection.rollback();
        console.error('Error saving range settings:', error);
        res.status(500).json({ error: 'Failed to save range settings.' });
    } finally {
        connection.release();
    }
});

// GET /api/fee-fines/global-settings
router.get('/global-settings', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    try {
        const [rows] = await db.query('SELECT * FROM fee_fine_general_settings');
        const settings = {};
        rows.forEach(r => { settings[r.setting_key] = r.setting_value; });
        res.json(settings);
    } catch (error) {
        console.error('Error fetching general fine settings:', error);
        res.status(500).json({ error: 'Failed to fetch settings.' });
    }
});

// POST /api/fee-fines/global-settings
router.post('/global-settings', requireRole('admin', 'coordinator', 'accountant'), async (req, res) => {
    const settings = req.body;
    try {
        for (const [key, val] of Object.entries(settings)) {
            await db.query(
                'INSERT INTO fee_fine_general_settings (setting_key, setting_value) VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value = ?',
                [key, String(val), String(val)]
            );
        }
        res.json({ message: 'General settings updated successfully.' });
    } catch (error) {
        console.error('Error saving general settings:', error);
        res.status(500).json({ error: 'Failed to save general settings.' });
    }
});

module.exports = router;
