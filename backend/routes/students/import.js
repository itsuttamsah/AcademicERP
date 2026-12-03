const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const unzipper = require('unzipper');
const XLSX = require('xlsx');
const db = require('../../mysqlClient'); // promise-based pool
const { requireRole } = require('../../middleware/authorize');

// Setup upload storage for temp import files
const importUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = path.join(__dirname, '../../uploads/temp');
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => cb(null, `import_${Date.now()}_${file.originalname}`)
  }),
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

// Helper: parse excel buffer
function parseExcel(filePath) {
  const wb = XLSX.readFile(filePath, { cellDates: true, raw: false });
  const result = { sheetNames: wb.SheetNames, sheets: {} };
  for (const name of wb.SheetNames) {
    result.sheets[name] = XLSX.utils.sheet_to_json(wb.Sheets[name], { defval: '' });
  }
  return result;
}

// POST /api/import/preview — parse excel and return sheet names + first-row column headers
router.post('/preview', requireRole('admin', 'coordinator'), importUpload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const parsed = parseExcel(req.file.path);
    const preview = {};
    for (const name of parsed.sheetNames) {
      const rows = parsed.sheets[name];
      preview[name] = rows.length > 0 ? Object.keys(rows[0]) : [];
    }
    res.json({ sheetNames: parsed.sheetNames, columns: preview, filePath: req.file.path });
  } catch (err) {
    next(err);
  }
});

// POST /api/import/execute — run the actual import
router.post('/execute', requireRole('admin', 'coordinator'), async (req, res, next) => {
  try {
    const { entity, updateBy, filePath, sheetName, mapping } = req.body;
    if (!filePath || !sheetName || !mapping || !entity) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    const resolvedPath = path.resolve(filePath);
    const tempDir = path.resolve(__dirname, '../../uploads/temp');
    if (!resolvedPath.startsWith(tempDir)) {
      return res.status(400).json({ error: 'Invalid file path: Must reside within temporary upload directory.' });
    }
    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Import file not found or has expired.' });
    }

    const parsed = parseExcel(resolvedPath);
    const rows = parsed.sheets[sheetName];
    if (!rows) return res.status(400).json({ error: `Sheet "${sheetName}" not found` });

    const results = { inserted: 0, updated: 0, skipped: 0, errors: [] };

    const validColsCache = {};
    const getValidCols = async (tableName) => {
      const allowedTables = new Set(['classes', 'sections', 'students', 'teachers']);
      if (!allowedTables.has(tableName)) throw new Error(`Invalid table: ${tableName}`);
      if (!validColsCache[tableName]) {
        const [dbCols] = await db.query(`SHOW COLUMNS FROM \`${tableName}\``);
        validColsCache[tableName] = new Set(dbCols.map(c => c.Field).filter(f => f !== 'id'));
      }
      return validColsCache[tableName];
    };

    const mapRow = (row) => {
      const obj = {};
      for (const m of mapping) {
        if (!m.targetField) continue;
        const val = m.sourceField ? (row[m.sourceField] ?? m.defaultValue ?? '') : (m.defaultValue ?? '');
        obj[m.targetField] = val === '' ? null : val;
      }
      return obj;
    };

    if (entity === 'CLASS') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          if (!obj.name && !obj.class_name) { results.skipped++; continue; }
          const className = obj.name || obj.class_name;
          obj.name = className;
          delete obj.class_name;

          // Resolve academic_year_id: year_name (e.g. 2078) → actual id
          if (obj.academic_year_id) {
            const [yr] = await db.query(
              'SELECT id FROM academic_years WHERE id = ? OR year_name = ?',
              [obj.academic_year_id, String(obj.academic_year_id)]
            );
            if (yr.length === 0) {
              results.errors.push(`Row ${i + 2}: Academic year "${obj.academic_year_id}" not found`);
              continue;
            }
            obj.academic_year_id = yr[0].id;
          }

          // Resolve board_id: board name (e.g. "School Board") → actual id
          if (obj.board_id) {
            const [bd] = await db.query(
              'SELECT id FROM boards WHERE id = ? OR board_name = ?',
              [obj.board_id, String(obj.board_id)]
            );
            if (bd.length === 0) {
              results.errors.push(`Row ${i + 2}: Board "${obj.board_id}" not found`);
              continue;
            }
            obj.board_id = bd[0].id;
          }

          const validCols = await getValidCols('classes');
          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== undefined && validCols.has(k));
          if (cols.length === 0) { results.skipped++; continue; }

          const [ex] = await db.query('SELECT id FROM classes WHERE name = ?', [className]);
          if (ex.length > 0) {
            const updateCols = cols.filter(c => c !== 'name');
            if (updateCols.length > 0) {
              const updateVals = updateCols.map(k => obj[k]);
              await db.query(`UPDATE classes SET ${updateCols.map(c => `\`${c}\`=?`).join(',')} WHERE id=?`, [...updateVals, ex[0].id]);
              results.updated++;
            } else {
              results.skipped++;
            }
            continue;
          }

          // Auto-increment order_no if not provided
          if (obj.order_no === undefined || obj.order_no === null || obj.order_no === '') {
            const [orderRows] = await db.query('SELECT MAX(order_no) as maxOrder FROM classes');
            obj.order_no = (orderRows[0].maxOrder || 0) + 1;
            if (!cols.includes('order_no')) cols.push('order_no');
          }

          const vals = cols.map(k => obj[k]);
          await db.query(`INSERT INTO classes (${cols.map(c => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, vals);
          results.inserted++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'SECTION') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          if (!obj.name && !obj.section_name) { results.skipped++; continue; }
          const sectionName = obj.name || obj.section_name;
          obj.name = sectionName;
          delete obj.section_name;

          // Resolve academic_year_id: year_name (e.g. 2078) → actual id
          if (obj.academic_year_id) {
            const [yr] = await db.query(
              'SELECT id FROM academic_years WHERE id = ? OR year_name = ?',
              [obj.academic_year_id, String(obj.academic_year_id)]
            );
            if (yr.length === 0) {
              results.errors.push(`Row ${i + 2}: Academic year "${obj.academic_year_id}" not found`);
              continue;
            }
            obj.academic_year_id = yr[0].id;
          }

          // Default is_active to 1 (Active) if not provided
          if (obj.is_active === undefined || obj.is_active === null || obj.is_active === '') {
            obj.is_active = 1;
          }

          const validCols = await getValidCols('sections');
          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== undefined && validCols.has(k));
          if (cols.length === 0) { results.skipped++; continue; }

          const [ex] = await db.query('SELECT id FROM sections WHERE name = ?', [sectionName]);
          if (ex.length > 0) {
            const updateCols = cols.filter(c => c !== 'name');
            if (updateCols.length > 0) {
              const updateVals = updateCols.map(k => obj[k]);
              await db.query(`UPDATE sections SET ${updateCols.map(c => `\`${c}\`=?`).join(',')} WHERE id=?`, [...updateVals, ex[0].id]);
              results.updated++;
            } else {
              results.skipped++;
            }
            continue;
          }

          // Auto-increment order_no if not provided
          if (obj.order_no === undefined || obj.order_no === null || obj.order_no === '') {
            const [orderRows] = await db.query('SELECT MAX(order_no) as maxOrder FROM sections');
            obj.order_no = (orderRows[0].maxOrder || 0) + 1;
            if (!cols.includes('order_no')) cols.push('order_no');
          }

          const vals = cols.map(k => obj[k]);
          await db.query(`INSERT INTO sections (${cols.map(c => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`, vals);
          results.inserted++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'CATEGORY') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          if (!obj.name || !obj.category_group || !obj.category_type) { results.skipped++; continue; }
          const grp = String(obj.category_group).toUpperCase();
          const typ = String(obj.category_type).toUpperCase();
          const [ex] = await db.query(
            'SELECT id, order_no FROM generic_categories WHERE category_group=? AND category_type=? AND name=?',
            [grp, typ, obj.name]
          );
          if (ex.length > 0) {
            await db.query(
              'UPDATE generic_categories SET order_no=?, description=? WHERE id=?',
              [obj.order_no || ex[0].order_no, obj.description || '', ex[0].id]
            );
            results.updated++;
          } else {
            let orderNo = obj.order_no;
            if (!orderNo) {
              const [orderRows] = await db.query(
                'SELECT MAX(order_no) as maxOrder FROM generic_categories WHERE category_group=? AND category_type=?',
                [grp, typ]
              );
              orderNo = (orderRows[0].maxOrder || 0) + 1;
            }
            await db.query(
              'INSERT INTO generic_categories (category_group, category_type, name, description, order_no) VALUES (?,?,?,?,?)',
              [grp, typ, obj.name, obj.description || '', orderNo]
            );
            results.inserted++;
          }
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'STUDENT') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);

          // If first_name is not provided but full_name is, split full_name
          if (!obj.first_name && obj.full_name) {
            const parts = String(obj.full_name).trim().split(/\s+/);
            if (parts.length === 1) {
              obj.first_name = parts[0];
            } else if (parts.length === 2) {
              obj.first_name = parts[0];
              obj.last_name = parts[1];
            } else if (parts.length > 2) {
              obj.first_name = parts[0];
              obj.last_name = parts[parts.length - 1];
              obj.middle_name = parts.slice(1, parts.length - 1).join(' ');
            }
          }
          delete obj.full_name; // Delete temporary field not present in DB schema

          if (!obj.first_name) { results.skipped++; continue; }
          if (obj.class_name && !obj.class_id) {
            const [cl] = await db.query('SELECT id FROM classes WHERE name = ?', [obj.class_name]);
            obj.class_id = cl[0]?.id || null;
          }
          if (obj.section_name && !obj.section_id) {
            const [sc] = await db.query('SELECT id FROM sections WHERE name = ?', [obj.section_name]);
            obj.section_id = sc[0]?.id || null;
          }
          delete obj.class_name; delete obj.section_name;
          obj.status = obj.status || 'active';

          if (!obj.registration_no) {
            results.errors.push(`Row ${i + 2}: RegNo (Registration Number) is required and cannot be null.`);
            results.skipped++;
            continue;
          }

          // Get valid columns from DB to avoid "Unknown column" errors
          const validCols = await getValidCols('students');

          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== undefined && validCols.has(k));
          const vals = cols.map(k => obj[k]);
          await db.query(
            `INSERT INTO students (${cols.map(c => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
            vals
          );
          results.inserted++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'EMPLOYEE') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          if (!obj.first_name) { results.skipped++; continue; }
          if (!obj.employee_code) {
            const [idRows] = await db.query(`SELECT MAX(id) as maxId FROM teachers`);
            obj.employee_code = `EMP-${String((idRows[0].maxId || 0) + 1).padStart(4, '0')}`;
          }
          const validCols = await getValidCols('teachers');
          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== undefined && validCols.has(k));
          if (cols.length === 0) { results.skipped++; continue; }
          const vals = cols.map(k => obj[k]);
          await db.query(
            `INSERT INTO teachers (${cols.map(c => `\`${c}\``).join(',')}) VALUES (${cols.map(() => '?').join(',')})`,
            vals
          );
          results.inserted++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'UPDATE_STUDENT') {
      const keyField = updateBy === 'Id' ? 'id' : 'registration_no';
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          const keyVal = obj[keyField];
          if (!keyVal) {
            results.errors.push(`Row ${i + 2}: StudentId is required for updates.`);
            results.skipped++;
            continue;
          }
          delete obj[keyField]; delete obj['registration_no']; delete obj['id'];

          // If first_name is not provided but full_name is, split full_name
          if (!obj.first_name && obj.full_name) {
            const parts = String(obj.full_name).trim().split(/\s+/);
            if (parts.length === 1) {
              obj.first_name = parts[0];
            } else if (parts.length === 2) {
              obj.first_name = parts[0];
              obj.last_name = parts[1];
            } else if (parts.length > 2) {
              obj.first_name = parts[0];
              obj.last_name = parts[parts.length - 1];
              obj.middle_name = parts.slice(1, parts.length - 1).join(' ');
            }
          }
          delete obj.full_name; // Delete temporary field not present in DB schema

          // Resolve Class and Section names to IDs if provided
          if (obj.class_name && !obj.class_id) {
            const [cl] = await db.query('SELECT id FROM classes WHERE name = ?', [obj.class_name]);
            obj.class_id = cl[0]?.id || null;
          }
          if (obj.section_name && !obj.section_id) {
            const [sc] = await db.query('SELECT id FROM sections WHERE name = ?', [obj.section_name]);
            obj.section_id = sc[0]?.id || null;
          }
          delete obj.class_name; delete obj.section_name;

          const validCols = await getValidCols('students');
          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== '' && validCols.has(k));
          if (cols.length === 0) { results.skipped++; continue; }
          const [ex] = await db.query(`SELECT id FROM students WHERE \`${keyField}\` = ?`, [keyVal]);
          if (ex.length === 0) { results.errors.push(`Row ${i + 2}: ${keyField} ${keyVal} not found`); continue; }
          await db.query(
            `UPDATE students SET ${cols.map(c => `\`${c}\`=?`).join(',')} WHERE \`${keyField}\`=?`,
            [...cols.map(c => obj[c]), keyVal]
          );
          results.updated++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'UPDATE_EMPLOYEE') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          const keyVal = obj['employee_code'];
          if (!keyVal) { results.skipped++; continue; }
          delete obj['employee_code'];
          const validCols = await getValidCols('teachers');
          const cols = Object.keys(obj).filter(k => obj[k] !== null && obj[k] !== '' && validCols.has(k));
          if (cols.length === 0) { results.skipped++; continue; }
          const [ex] = await db.query('SELECT id FROM teachers WHERE employee_code = ?', [keyVal]);
          if (ex.length === 0) { results.errors.push(`Row ${i + 2}: EmployeeCode ${keyVal} not found`); continue; }
          await db.query(
            `UPDATE teachers SET ${cols.map(c => `\`${c}\`=?`).join(',')} WHERE employee_code=?`,
            [...cols.map(c => obj[c]), keyVal]
          );
          results.updated++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'IMPORT_STUDENT_DOB') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          const keyVal = obj['id'];
          if (!keyVal) { results.skipped++; continue; }
          const [ex] = await db.query('SELECT id FROM students WHERE id = ?', [keyVal]);
          if (ex.length === 0) { results.errors.push(`Row ${i + 2}: StudentId ${keyVal} not found`); continue; }
          await db.query(
            'UPDATE students SET dob_bs=?, dob_ad=? WHERE id=?',
            [obj.dob_bs || null, obj.dob_ad || null, keyVal]
          );
          results.updated++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'IMPORT_EMPLOYEE_DOB') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          const keyVal = obj['employee_code'];
          if (!keyVal) { results.skipped++; continue; }
          const [ex] = await db.query('SELECT id FROM teachers WHERE employee_code = ?', [keyVal]);
          if (ex.length === 0) { results.errors.push(`Row ${i + 2}: EmployeeCode ${keyVal} not found`); continue; }
          await db.query(
            'UPDATE teachers SET dob_bs=?, dob_ad=? WHERE employee_code=?',
            [obj.dob_bs || null, obj.dob_ad || null, keyVal]
          );
          results.updated++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else if (entity === 'IMPORT_STUDENT_ADMIT_DATE') {
      for (let i = 0; i < rows.length; i++) {
        try {
          const obj = mapRow(rows[i]);
          const keyVal = obj['id'];
          if (!keyVal) { results.skipped++; continue; }
          const [ex] = await db.query('SELECT id FROM students WHERE id = ?', [keyVal]);
          if (ex.length === 0) { results.errors.push(`Row ${i + 2}: StudentId ${keyVal} not found`); continue; }
          await db.query(
            'UPDATE students SET admit_date=? WHERE id=?',
            [obj.admit_date || null, keyVal]
          );
          results.updated++;
        } catch (e) { results.errors.push(`Row ${i + 2}: ${e.message}`); }
      }
    }
    else {
      return res.status(400).json({ error: `Unknown entity: ${entity}` });
    }

    try { fs.unlinkSync(filePath); } catch (e) { /* ignore */ }

    res.json(results);
  } catch (err) {
    next(err);
  }
});

// POST /api/import/photo — import photos from zip
router.post('/photo', requireRole('admin', 'coordinator'), importUpload.single('file'), async (req, res, next) => {
  try {
    const { entity, updateBy } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const isStudent = entity === 'IMPORT_STUDENT_PHOTO';
    const keyColumn = isStudent ? (updateBy === 'Id' ? 'id' : 'registration_no') : 'employee_code';
    const table = isStudent ? 'students' : 'teachers';
    const results = { updated: 0, skipped: 0, errors: [] };

    // Use specific directories for student vs teacher photos
    const uploadSubdir = isStudent ? 'students' : 'teachers';
    const uploadsDir = path.join(__dirname, `../../uploads/${uploadSubdir}`);
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const zipPath = req.file.path;

    await new Promise((resolve, reject) => {
      fs.createReadStream(zipPath)
        .pipe(unzipper.Parse())
        .on('entry', async (entry) => {
          const fileName = path.basename(entry.path);
          const ext = path.extname(fileName).toLowerCase();
          const baseName = path.basename(fileName, ext);
          if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            entry.autodrain();
            return;
          }
          const outName = `photo_${Date.now()}_${fileName}`;
          const outPath = path.join(uploadsDir, outName);
          try {
            await new Promise((res2, rej2) => {
              entry.pipe(fs.createWriteStream(outPath))
                .on('finish', res2).on('error', rej2);
            });
            const [rows] = await db.query(
              `SELECT id FROM ${table} WHERE ${keyColumn} = ?`, [baseName]
            );
            if (rows.length === 0) {
              results.skipped++;
            } else {
              await db.query(
                `UPDATE ${table} SET photo = ? WHERE ${keyColumn} = ?`, [outName, baseName]
              );
              results.updated++;
            }
          } catch (e) {
            results.errors.push(`${fileName}: ${e.message}`);
          }
        })
        .on('finish', resolve)
        .on('error', reject);
    });

    try { fs.unlinkSync(zipPath); } catch (e) { /* ignore */ }
    res.json(results);
  } catch (err) {
    next(err);
  }
});

module.exports = router;