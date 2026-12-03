// backend/routes/academic/academic_setup_config.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

const TABLE = 'academic_setup_config';

const DEFAULT_CONFIG = {
  sectionWiseSubjectMapping: false,
  sectionWiseMarkSetup: false,
};

const academicSetupConfigSchema = z.object({
  sectionWiseSubjectMapping: z.boolean().optional(),
  sectionWiseMarkSetup: z.boolean().optional(),
}).passthrough();

// Ensure table exists on first use
const ensureTable = async () => {
  await db.query(`
    CREATE TABLE IF NOT EXISTS \`${TABLE}\` (
      \`id\` int(11) NOT NULL DEFAULT 1,
      \`config_json\` longtext NOT NULL,
      \`updated_at\` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
      PRIMARY KEY (\`id\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci
  `);
  await db.query(
    `INSERT IGNORE INTO \`${TABLE}\` (\`id\`, \`config_json\`) VALUES (1, ?)`,
    [JSON.stringify(DEFAULT_CONFIG)]
  );
};

ensureTable().catch(() => {});

// GET /api/academic-setup-config
router.get('/', async (req, res, next) => {
  try {
    const [rows] = await db.query(`SELECT config_json FROM \`${TABLE}\` WHERE id = 1`);
    if (!rows || rows.length === 0) {
      return res.json(DEFAULT_CONFIG);
    }
    const cfg = JSON.parse(rows[0].config_json || '{}');
    return res.json({ ...DEFAULT_CONFIG, ...cfg });
  } catch (err) {
    next(err);
  }
});

// POST /api/academic-setup-config
router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(academicSetupConfigSchema),
  async (req, res, next) => {
    try {
      const config = { ...DEFAULT_CONFIG, ...req.body };
      await db.query(
        `INSERT INTO \`${TABLE}\` (id, config_json) VALUES (1, ?) ON DUPLICATE KEY UPDATE config_json = VALUES(config_json)`,
        [JSON.stringify(config)]
      );
      return res.json({ success: true, config });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
