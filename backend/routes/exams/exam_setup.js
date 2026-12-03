const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const blockMarksheetPayloadSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  exam_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  blocks: z.array(z.object({
    student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    remarks: z.string().trim().max(500).optional().nullable(),
  })).default([]),
});

const blockGroupMarksheetPayloadSchema = z.object({
  class_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
  section_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  group_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  blocks: z.array(z.object({
    student_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
    remarks: z.string().trim().max(500).optional().nullable(),
  })).default([]),
});

const templateMappingsPayloadSchema = z.object({
  exam_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  group_id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  mappings: z.record(z.object({
    marksheet: z.string().trim().max(100).optional().nullable(),
    admitCard: z.string().trim().max(100).optional().nullable(),
  })).default({}),
});

// ==========================================
// 2. Table Helpers
// ==========================================
const ensureKVTable = async (table) => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS ${table} (
      id INT PRIMARY KEY DEFAULT 1,
      config_json LONGTEXT NOT NULL,
      updated_at DATETIME DEFAULT NOW() ON UPDATE NOW()
    )
  `);
};

const ensureBlockTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS exam_blocked_marksheets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      class_id INT,
      section_id INT,
      exam_id INT,
      remarks VARCHAR(500),
      created_at DATETIME DEFAULT NOW(),
      UNIQUE KEY uq_block (student_id, exam_id)
    )
  `);
};

const ensureGroupBlockTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS exam_blocked_group_marksheets (
      id INT AUTO_INCREMENT PRIMARY KEY,
      student_id INT NOT NULL,
      class_id INT,
      section_id INT,
      group_id INT,
      remarks VARCHAR(500),
      created_at DATETIME DEFAULT NOW(),
      UNIQUE KEY uq_group_block (student_id, group_id)
    )
  `);
};

const ensureTemplateMappingTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS exam_template_mappings (
      id INT AUTO_INCREMENT PRIMARY KEY,
      exam_id INT,
      group_id INT,
      class_id INT NOT NULL,
      marksheet_template VARCHAR(100),
      admit_card_template VARCHAR(100),
      updated_at DATETIME DEFAULT NOW() ON UPDATE NOW(),
      UNIQUE KEY uq_tmpl (exam_id, group_id, class_id)
    )
  `);
};

// ==========================================
// 3. Route Handlers
// ==========================================

// ── General Config ──
router.get('/general-config', async (req, res, next) => {
  try {
    await ensureKVTable('exam_setup_config');
    const [rows] = await db.query('SELECT config_json FROM exam_setup_config WHERE id = 1');
    if (rows.length === 0) return res.json({});
    res.json(JSON.parse(rows[0].config_json));
  } catch (err) {
    next(err);
  }
});

router.post('/general-config', requireRole('admin', 'superadmin', 'coordinator'), async (req, res, next) => {
  try {
    await ensureKVTable('exam_setup_config');
    const json = JSON.stringify(req.body);
    await db.query(
      `INSERT INTO exam_setup_config (id, config_json) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_at = NOW()`,
      [json]
    );
    res.json({ success: true, message: 'General configuration saved successfully' });
  } catch (err) {
    next(err);
  }
});

// ── App Config ──
router.get('/app-config', async (req, res, next) => {
  try {
    await ensureKVTable('exam_app_config');
    const [rows] = await db.query('SELECT config_json FROM exam_app_config WHERE id = 1');
    if (rows.length === 0) return res.json({});
    res.json(JSON.parse(rows[0].config_json));
  } catch (err) {
    next(err);
  }
});

router.post('/app-config', requireRole('admin', 'superadmin', 'coordinator'), async (req, res, next) => {
  try {
    await ensureKVTable('exam_app_config');
    const json = JSON.stringify(req.body);
    await db.query(
      `INSERT INTO exam_app_config (id, config_json) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_at = NOW()`,
      [json]
    );
    res.json({ success: true, message: 'App configuration saved successfully' });
  } catch (err) {
    next(err);
  }
});

// ── Block Marksheet ──
router.get('/blocked-marksheets', async (req, res, next) => {
  const { class_id, section_id, exam_id } = req.query;
  try {
    await ensureBlockTable();
    if (!class_id) return res.json([]);
    let q = 'SELECT * FROM exam_blocked_marksheets WHERE class_id = ?';
    const params = [class_id];
    if (section_id) { q += ' AND section_id = ?'; params.push(section_id); }
    if (exam_id) { q += ' AND exam_id = ?'; params.push(exam_id); }
    const [rows] = await db.query(q, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/block-marksheets',
  requireRole('admin', 'superadmin', 'coordinator'),
  validate(blockMarksheetPayloadSchema),
  async (req, res, next) => {
    const { class_id, section_id, exam_id, blocks } = req.body;
    const conn = await db.getConnection();
    try {
      await ensureBlockTable();
      await conn.beginTransaction();
      let del = 'DELETE FROM exam_blocked_marksheets WHERE class_id = ?';
      const delParams = [class_id];
      if (section_id) { del += ' AND section_id = ?'; delParams.push(section_id); }
      if (exam_id) { del += ' AND exam_id = ?'; delParams.push(exam_id); }
      await conn.query(del, delParams);

      for (const b of (blocks || [])) {
        await conn.query(
          `INSERT INTO exam_blocked_marksheets (student_id, class_id, section_id, exam_id, remarks)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE remarks = VALUES(remarks)`,
          [b.student_id, class_id, section_id || null, exam_id || null, b.remarks || null]
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Block marksheets saved successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// ── Block Group Marksheet ──
router.get('/blocked-group-marksheets', async (req, res, next) => {
  const { class_id, section_id, group_id } = req.query;
  try {
    await ensureGroupBlockTable();
    if (!class_id) return res.json([]);
    let q = 'SELECT * FROM exam_blocked_group_marksheets WHERE class_id = ?';
    const params = [class_id];
    if (section_id) { q += ' AND section_id = ?'; params.push(section_id); }
    if (group_id) { q += ' AND group_id = ?'; params.push(group_id); }
    const [rows] = await db.query(q, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/block-group-marksheets',
  requireRole('admin', 'superadmin', 'coordinator'),
  validate(blockGroupMarksheetPayloadSchema),
  async (req, res, next) => {
    const { class_id, section_id, group_id, blocks } = req.body;
    const conn = await db.getConnection();
    try {
      await ensureGroupBlockTable();
      await conn.beginTransaction();
      let del = 'DELETE FROM exam_blocked_group_marksheets WHERE class_id = ?';
      const delParams = [class_id];
      if (section_id) { del += ' AND section_id = ?'; delParams.push(section_id); }
      if (group_id) { del += ' AND group_id = ?'; delParams.push(group_id); }
      await conn.query(del, delParams);

      for (const b of (blocks || [])) {
        await conn.query(
          `INSERT INTO exam_blocked_group_marksheets (student_id, class_id, section_id, group_id, remarks)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE remarks = VALUES(remarks)`,
          [b.student_id, class_id, section_id || null, group_id || null, b.remarks || null]
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Group block marksheets saved successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

// ── Template Mappings ──
router.get('/template-mappings', async (req, res, next) => {
  const { exam_id, group_id } = req.query;
  try {
    await ensureTemplateMappingTable();
    let q = 'SELECT * FROM exam_template_mappings WHERE 1=1';
    const params = [];
    if (exam_id) { q += ' AND exam_id = ?'; params.push(exam_id); }
    if (group_id) { q += ' AND group_id = ?'; params.push(group_id); }
    const [rows] = await db.query(q, params);
    const result = {};
    rows.forEach(r => {
      result[r.class_id] = { marksheet: r.marksheet_template || '', admitCard: r.admit_card_template || '' };
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/template-mappings',
  requireRole('admin', 'superadmin', 'coordinator'),
  validate(templateMappingsPayloadSchema),
  async (req, res, next) => {
    const { exam_id, group_id, mappings } = req.body;
    const conn = await db.getConnection();
    try {
      await ensureTemplateMappingTable();
      await conn.beginTransaction();
      for (const [classId, tmpl] of Object.entries(mappings || {})) {
        await conn.query(
          `INSERT INTO exam_template_mappings (exam_id, group_id, class_id, marksheet_template, admit_card_template)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE marksheet_template = VALUES(marksheet_template), admit_card_template = VALUES(admit_card_template), updated_at = NOW()`,
          [exam_id || null, group_id || null, classId, tmpl.marksheet || null, tmpl.admitCard || null]
        );
      }
      await conn.commit();
      res.json({ success: true, message: 'Template mappings saved successfully' });
    } catch (err) {
      await conn.rollback();
      next(err);
    } finally {
      conn.release();
    }
  }
);

module.exports = router;
