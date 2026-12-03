// backend/routes/schedule/teacher_quotas.js
const express = require('express');
const router  = express.Router();
const { z } = require('zod');
const db      = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const quotaPayloadSchema = z.object({
  teacher_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  weekly_quota: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  sunday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  monday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  tuesday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  wednesday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  thursday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  friday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  saturday: z.union([z.number(), z.string().transform(Number)]).optional().default(0),
  can_block: z.boolean().optional().default(false),
});

const bulkQuotaPayloadSchema = z.object({
  quotas: z.array(quotaPayloadSchema).min(1, 'quotas array cannot be empty'),
});

// GET all quotas with teacher info, optional department/designation filter
router.get('/', async (req, res, next) => {
  try {
    const { department, designation } = req.query;
    let sql = `
      SELECT
        t.id AS teacher_id, t.employee_code, t.first_name, t.middle_name, t.last_name,
        t.department, t.designation, t.status AS emp_status,
        COALESCE(tq.id, 0)           AS quota_id,
        COALESCE(tq.weekly_quota, 0) AS weekly_quota,
        COALESCE(tq.sunday,    0)    AS sunday,
        COALESCE(tq.monday,    0)    AS monday,
        COALESCE(tq.tuesday,   0)    AS tuesday,
        COALESCE(tq.wednesday, 0)    AS wednesday,
        COALESCE(tq.thursday,  0)    AS thursday,
        COALESCE(tq.friday,    0)    AS friday,
        COALESCE(tq.saturday,  0)    AS saturday,
        COALESCE(tq.can_block, 0)    AS can_block
      FROM teachers t
      LEFT JOIN teacher_quotas tq ON tq.teacher_id = t.id
      WHERE (t.status IS NULL OR LOWER(t.status) NOT IN ('left', 'inactive'))
    `;
    const params = [];
    if (department) { sql += ' AND t.department = ?'; params.push(department); }
    if (designation) { sql += ' AND t.designation = ?'; params.push(designation); }
    sql += ' ORDER BY t.employee_code ASC';
    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// GET distinct departments
router.get('/departments', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      "SELECT DISTINCT department FROM teachers WHERE department IS NOT NULL AND department != '' ORDER BY department ASC"
    );
    res.json(rows.map(r => r.department));
  } catch (err) {
    next(err);
  }
});

// GET distinct designations
router.get('/designations', async (req, res, next) => {
  try {
    const [rows] = await db.query(
      "SELECT DISTINCT designation FROM teachers WHERE designation IS NOT NULL AND designation != '' ORDER BY designation ASC"
    );
    res.json(rows.map(r => r.designation));
  } catch (err) {
    next(err);
  }
});

// POST / PUT — upsert quota for a teacher
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(quotaPayloadSchema),
  async (req, res, next) => {
    try {
      const { teacher_id, weekly_quota, sunday, monday, tuesday, wednesday,
              thursday, friday, saturday, can_block } = req.body;

      await db.query(
        `INSERT INTO teacher_quotas
          (teacher_id, weekly_quota, sunday, monday, tuesday, wednesday, thursday, friday, saturday, can_block)
         VALUES (?,?,?,?,?,?,?,?,?,?)
         ON DUPLICATE KEY UPDATE
          weekly_quota=VALUES(weekly_quota), sunday=VALUES(sunday), monday=VALUES(monday),
          tuesday=VALUES(tuesday), wednesday=VALUES(wednesday), thursday=VALUES(thursday),
          friday=VALUES(friday), saturday=VALUES(saturday), can_block=VALUES(can_block)`,
        [teacher_id, weekly_quota || 0, sunday || 0, monday || 0, tuesday || 0,
         wednesday || 0, thursday || 0, friday || 0, saturday || 0, can_block ? 1 : 0]
      );
      res.json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

// POST bulk save (array)
router.post(
  '/bulk',
  requireRole('admin', 'coordinator'),
  validate(bulkQuotaPayloadSchema),
  async (req, res, next) => {
    const { quotas } = req.body;
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      for (const q of quotas) {
        await conn.query(
          `INSERT INTO teacher_quotas
            (teacher_id, weekly_quota, sunday, monday, tuesday, wednesday, thursday, friday, saturday, can_block)
           VALUES (?,?,?,?,?,?,?,?,?,?)
           ON DUPLICATE KEY UPDATE
            weekly_quota=VALUES(weekly_quota), sunday=VALUES(sunday), monday=VALUES(monday),
            tuesday=VALUES(tuesday), wednesday=VALUES(wednesday), thursday=VALUES(thursday),
            friday=VALUES(friday), saturday=VALUES(saturday), can_block=VALUES(can_block)`,
          [q.teacher_id, q.weekly_quota || 0, q.sunday || 0, q.monday || 0, q.tuesday || 0,
           q.wednesday || 0, q.thursday || 0, q.friday || 0, q.saturday || 0, q.can_block ? 1 : 0]
        );
      }
      await conn.commit();
      res.json({ success: true });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
