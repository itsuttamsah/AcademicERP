// backend/routes/academic/generic_categories.js
const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../../mysqlClient');
const validate = require('../../middleware/validate');
const { requireRole } = require('../../middleware/authorize');

// Helper to normalize category group/type strings (e.g. 'House Name' -> 'HOUSE_NAME')
const normalizeCode = (val) => {
  if (!val) return val;
  return String(val).trim().toUpperCase().replace(/\s+/g, '_');
};

const getCategoriesQuerySchema = z.object({
  group: z.string().trim().optional(),
  type: z.string().trim().optional(),
});

const categoryPayloadSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().nullable(),
  category_group: z.string().trim().min(1).max(100),
  category_type: z.string().trim().min(1).max(100),
  name: z.string().trim().min(1).max(255),
  description: z.string().trim().max(1000).optional().nullable(),
  parent_name: z.string().trim().max(255).optional().nullable(),
  order_no: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).optional().default(0),
});

const idParamSchema = z.object({
  id: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]),
});

router.get('/', validate(getCategoriesQuerySchema, 'query'), async (req, res, next) => {
  const { group, type } = req.query;
  try {
    let query = 'SELECT * FROM generic_categories WHERE 1=1';
    const params = [];
    
    if (group) {
      query += ' AND UPPER(category_group) = ?';
      params.push(normalizeCode(group));
    }
    if (type) {
      query += ' AND UPPER(REPLACE(category_type, " ", "_")) = ?';
      params.push(normalizeCode(type));
    }
    
    query += ' ORDER BY category_group, category_type, order_no ASC';
    
    const [rows] = await db.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post(
  '/',
  requireRole('admin', 'coordinator'),
  validate(categoryPayloadSchema),
  async (req, res, next) => {
    const { id, category_group, category_type, name, description, parent_name, order_no } = req.body;
    
    const normGroup = normalizeCode(category_group);
    const normType = normalizeCode(category_type);

    try {
      if (id) {
        await db.query(
          `UPDATE generic_categories 
           SET name=?, description=?, parent_name=?, order_no=? 
           WHERE id=?`,
          [name, description || '', parent_name || '', order_no || 0, id]
        );
        res.json({ success: true, id });
      } else {
        const [result] = await db.query(
          `INSERT INTO generic_categories 
           (category_group, category_type, name, description, parent_name, order_no) 
           VALUES (?, ?, ?, ?, ?, ?)`,
          [normGroup, normType, name, description || '', parent_name || '', order_no || 0]
        );
        res.json({ success: true, id: result.insertId });
      }
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ error: 'A category with this name already exists in this type' });
      }
      next(err);
    }
  }
);

router.delete(
  '/:id',
  requireRole('admin', 'coordinator'),
  validate(idParamSchema, 'params'),
  async (req, res, next) => {
    try {
      await db.query('DELETE FROM generic_categories WHERE id=?', [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(400).json({ error: 'Cannot delete category because it is in use.' });
      }
      next(err);
    }
  }
);

module.exports = router;
