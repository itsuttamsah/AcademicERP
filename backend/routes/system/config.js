const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { requireRole } = require('../../middleware/authorize');

// Ensure uploads/config directory exists
const uploadDir = path.join(__dirname, '..', '..', 'uploads', 'config');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + ext);
  }
});
const upload = multer({ storage });

// Ensure optional columns exist (add if missing)
const ensureOptionalColumns = async () => {
  try {
    await db.query("ALTER TABLE school_info ADD COLUMN principal_signature VARCHAR(255) NULL");
  } catch (err) {
    // ignore if column already exists or any other error — safe to continue
  }

  try {
    await db.query("ALTER TABLE school_info ADD COLUMN reg_prefix VARCHAR(100) NULL");
  } catch (err) {
    // ignore if column already exists or any other error — safe to continue
  }

  try {
    await db.query("ALTER TABLE school_info ADD COLUMN reg_start INT NOT NULL DEFAULT 1");
  } catch (err) {
    // ignore if column already exists or any other error — safe to continue
  }
};
ensureOptionalColumns().catch(() => {});

// Get school info
router.get('/school_info', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM school_info LIMIT 1');
    if (rows.length > 0) {
      res.json(rows[0]);
    } else {
      res.json({});
    }
  } catch (error) {
    console.error('Error fetching school info:', error);
    res.status(500).json({ error: error.message });
  }
});

// Upsert school info
router.post('/school_info', requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const data = req.body;

    // Check if a record exists
    const [existing] = await db.query('SELECT id FROM school_info LIMIT 1');

    if (existing.length > 0) {
      // Update
      const id = existing[0].id;
      const updateQuery = `
        UPDATE school_info SET 
        name = ?, displayName = ?, address = ?, state = ?, country = ?, zipCode = ?,
        registration_no = ?, reg_prefix = ?, reg_start = ?, pan_vat = ?, phone = ?, faxNo = ?, email = ?, website = ?,
        apiUrl = ?, established_date = ?, affiliatedTo = ?, slogan = ?,
        base_date_style = ?, date_format = ?, date_separator = ?, print_preview_as = ?,
        no_of_copies = ?, cancel_voucher_days = ?, hide_page_header = ?, hide_page_footer = ?,
        hide_company_name = ?, hide_company_address = ?, hide_report_name = ?, hide_print_date = ?,
        hide_page_no = ?, store_list_state = ?, store_screen_capture = ?, print_date_with_time = ?,
        logo = ?, document_logo = ?, banner = ?, principal_signature = ?
        WHERE id = ?
      `;
      const values = [
        data.name, data.displayName, data.address, data.state, data.country, data.zipCode,
        data.registration_no, data.reg_prefix || '', Number(data.reg_start) || 1, data.pan_vat, data.phone, data.faxNo, data.email, data.website,
        data.apiUrl, data.established_date, data.affiliatedTo, data.slogan,
        data.base_date_style, data.date_format, data.date_separator, data.print_preview_as,
        data.no_of_copies || 1, data.cancel_voucher_days || 0, data.hide_page_header, data.hide_page_footer,
        data.hide_company_name, data.hide_company_address, data.hide_report_name, data.hide_print_date,
        data.hide_page_no, data.store_list_state, data.store_screen_capture, data.print_date_with_time,
        data.logo || null, data.document_logo || null, data.banner || null, data.principal_signature || null,
        id
      ];
      await db.query(updateQuery, values);
    } else {
      // Insert
      const insertQuery = `
        INSERT INTO school_info (
          name, displayName, address, state, country, zipCode,
          registration_no, reg_prefix, reg_start, pan_vat, phone, faxNo, email, website,
          apiUrl, established_date, affiliatedTo, slogan,
          base_date_style, date_format, date_separator, print_preview_as,
          no_of_copies, cancel_voucher_days, hide_page_header, hide_page_footer,
          hide_company_name, hide_company_address, hide_report_name, hide_print_date,
          hide_page_no, store_list_state, store_screen_capture, print_date_with_time,
          logo, document_logo, banner, principal_signature
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `;
      const values = [
        data.name, data.displayName, data.address, data.state, data.country, data.zipCode,
        data.registration_no, data.reg_prefix || '', Number(data.reg_start) || 1, data.pan_vat, data.phone, data.faxNo, data.email, data.website,
        data.apiUrl, data.established_date, data.affiliatedTo, data.slogan,
        data.base_date_style, data.date_format, data.date_separator, data.print_preview_as,
        data.no_of_copies || 1, data.cancel_voucher_days || 0, data.hide_page_header, data.hide_page_footer,
        data.hide_company_name, data.hide_company_address, data.hide_report_name, data.hide_print_date,
        data.hide_page_no, data.store_list_state, data.store_screen_capture, data.print_date_with_time,
        data.logo || null, data.document_logo || null, data.banner || null, data.principal_signature || null
      ];
      await db.query(insertQuery, values);
    }

    res.json({ success: true, message: 'Updated successfully' });
  } catch (error) {
    console.error('Error saving school info:', error);
    res.status(500).json({ error: error.message });
  }
});

// Upload route
router.post('/upload-image', requireRole('admin', 'superadmin'), upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const imageUrl = `/uploads/config/${req.file.filename}`;
    res.json({ url: imageUrl });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Dedicated principal signature upload
router.post('/school_info/upload-principal-signature', requireRole('admin', 'superadmin'), upload.single('image'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const imageUrl = `/uploads/config/${req.file.filename}`;

    // Ensure a school_info row exists; update principal_signature
    const [existing] = await db.query('SELECT id FROM school_info LIMIT 1');
    if (existing.length > 0) {
      const id = existing[0].id;
      await db.query('UPDATE school_info SET principal_signature = ? WHERE id = ?', [imageUrl, id]);
    } else {
      await db.query('INSERT INTO school_info (principal_signature) VALUES (?)', [imageUrl]);
    }

    res.json({ url: imageUrl });
  } catch (err) {
    console.error('Error uploading principal signature:', err);
    res.status(500).json({ error: 'Failed to upload principal signature' });
  }
});

// ─── Menu Visibility ────────────────────────────────────────────────────────

// GET all visibility settings — returns { menuId: true/false, ... }
router.get('/menu-visibility', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT menu_id, is_visible FROM menu_visibility');
    const result = {};
    rows.forEach(r => { result[r.menu_id] = r.is_visible === 1; });
    res.json(result);
  } catch (error) {
    console.error('Error fetching menu visibility:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST upsert a single menu item's visibility
router.post('/menu-visibility', requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { menu_id, is_visible } = req.body;
    if (!menu_id) return res.status(400).json({ error: 'menu_id is required' });

    await db.query(
      `INSERT INTO menu_visibility (menu_id, is_visible)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE is_visible = VALUES(is_visible)`,
      [menu_id, is_visible ? 1 : 0]
    );
    res.json({ success: true });
  } catch (error) {
    console.error('Error updating menu visibility:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET security settings
router.get('/security', async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM security_settings LIMIT 1');
    if (rows.length > 0) {
      res.json(rows[0]);
    } else {
      res.json({ inactivity_timeout: 15, tab_close_timeout: 2, logout_on_browser_close: 1 });
    }
  } catch (error) {
    console.error('Error fetching security settings:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST update security settings
router.post('/security', requireRole('admin', 'superadmin'), async (req, res) => {
  try {
    const { inactivity_timeout, tab_close_timeout, logout_on_browser_close } = req.body;

    const [existing] = await db.query('SELECT id FROM security_settings LIMIT 1');
    if (existing.length > 0) {
      const id = existing[0].id;
      await db.query(
        'UPDATE security_settings SET inactivity_timeout = ?, tab_close_timeout = ?, logout_on_browser_close = ? WHERE id = ?',
        [inactivity_timeout || 15, tab_close_timeout || 2, logout_on_browser_close ? 1 : 0, id]
      );
    } else {
      await db.query(
        'INSERT INTO security_settings (inactivity_timeout, tab_close_timeout, logout_on_browser_close) VALUES (?, ?, ?)',
        [inactivity_timeout || 15, tab_close_timeout || 2, logout_on_browser_close ? 1 : 0]
      );
    }
    res.json({ success: true, message: 'Security settings updated successfully' });
  } catch (error) {
    console.error('Error saving security settings:', error);
    res.status(500).json({ error: error.message });
  }
});

// Auto-create/alter form_config table if it doesn't exist
const createFormConfigTable = async () => {
  try {
    // Check information_schema to detect tables that exist on disk but have no engine (corrupted)
    const [[dbRow]] = await db.query('SELECT DATABASE() as db');
    const currentDb = dbRow && dbRow.db ? dbRow.db : (process.env.DB_NAME || 'medhavan_academic_erp');
    const [tblInfo] = await db.query(
      `SELECT ENGINE FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'form_config'`,
      [currentDb]
    );

    if (tblInfo && tblInfo.length > 0 && tblInfo[0].ENGINE === null) {
      console.warn('⚠️ form_config appears corrupted (no engine). Attempting DROP TABLE IF EXISTS form_config');
      try {
        await db.query('DROP TABLE IF EXISTS form_config');
        console.log('✅ Dropped corrupted form_config (if present)');
      } catch (dropErr) {
        console.error('❌ Failed to drop corrupted form_config. Manual cleanup required. Error:', dropErr.message);
        return; // avoid trying to create on top of a corrupted table
      }
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS form_config (
        id INT AUTO_INCREMENT PRIMARY KEY,
        form_name VARCHAR(100) NOT NULL,
        field_key VARCHAR(100) NOT NULL,
        is_visible TINYINT(1) DEFAULT 1,
        is_mandatory TINYINT(1) DEFAULT 0,
        label_en VARCHAR(255) DEFAULT '',
        section VARCHAR(255) DEFAULT '',
        order_no INT DEFAULT 0,
        can_edit TINYINT(1) DEFAULT 1,
        UNIQUE KEY unique_form_field (form_name, field_key)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Check and add order_no if missing
    const [cols] = await db.query("SHOW COLUMNS FROM form_config LIKE 'order_no'");
    if (cols.length === 0) {
      await db.query("ALTER TABLE form_config ADD COLUMN order_no INT DEFAULT 0");
      console.log('✅ Added column order_no to form_config');
    }

    // Check and add can_edit if missing
    const [cols2] = await db.query("SHOW COLUMNS FROM form_config LIKE 'can_edit'");
    if (cols2.length === 0) {
      await db.query("ALTER TABLE form_config ADD COLUMN can_edit TINYINT(1) DEFAULT 1");
      console.log('✅ Added column can_edit to form_config');
    }

    console.log('✅ form_config table verified/created/altered');
  } catch (err) {
    console.error('❌ Error creating/altering form_config table:', err.message);
  }
};
createFormConfigTable();

const DEFAULT_FORM_CONFIGS = {
  student_admission: {
    fields: {
      first_name: { label_en: 'First Name', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'STUDENT INFORMATION' },
      middle_name: { label_en: 'Middle Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'STUDENT INFORMATION' },
      last_name: { label_en: 'Last Name', is_visible: true, is_mandatory: true, can_edit: true, order_no: 3, section: 'STUDENT INFORMATION' },
      first_name_nep: { label_en: 'पहिलो नाम', is_visible: true, is_mandatory: true, can_edit: true, order_no: 4, section: 'STUDENT INFORMATION' },
      middle_name_nep: { label_en: 'बीचको नाम', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'STUDENT INFORMATION' },
      last_name_nep: { label_en: 'थर', is_visible: true, is_mandatory: true, can_edit: true, order_no: 6, section: 'STUDENT INFORMATION' },
      gender: { label_en: 'Gender', is_visible: true, is_mandatory: true, can_edit: true, order_no: 7, section: 'STUDENT INFORMATION' },
      dob_bs: { label_en: 'DOB (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'STUDENT INFORMATION' },
      dob_ad: { label_en: 'DOB (AD)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 9, section: 'STUDENT INFORMATION' },
      religion: { label_en: 'Religion', is_visible: true, is_mandatory: false, can_edit: true, order_no: 10, section: 'STUDENT INFORMATION' },
      janajati_status: { label_en: 'Is Disadvantaged Janajati?', is_visible: true, is_mandatory: false, can_edit: true, order_no: 11, section: 'STUDENT INFORMATION' },
      caste: { label_en: 'Caste / Ethnicity', is_visible: true, is_mandatory: false, can_edit: true, order_no: 12, section: 'STUDENT INFORMATION' },
      nationality: { label_en: 'Nationality', is_visible: true, is_mandatory: false, can_edit: true, order_no: 13, section: 'STUDENT INFORMATION' },
      blood_group: { label_en: 'Blood Group', is_visible: true, is_mandatory: false, can_edit: true, order_no: 14, section: 'STUDENT INFORMATION' },
      mother_tongue: { label_en: 'Mother Tongue', is_visible: true, is_mandatory: false, can_edit: true, order_no: 15, section: 'STUDENT INFORMATION' },
      contact_no: { label_en: 'Contact No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 16, section: 'STUDENT INFORMATION' },
      email: { label_en: 'Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 17, section: 'STUDENT INFORMATION' },
      height: { label_en: 'Height (Ft/In)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 18, section: 'STUDENT INFORMATION' },
      weight: { label_en: 'Weight (Kg)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 19, section: 'STUDENT INFORMATION' },
      aim: { label_en: 'Aim', is_visible: true, is_mandatory: false, can_edit: true, order_no: 20, section: 'STUDENT INFORMATION' },
      physical_disability: { label_en: 'Is Physical Disability?', is_visible: true, is_mandatory: false, can_edit: true, order_no: 21, section: 'STUDENT INFORMATION' },
      birth_cert_no: { label_en: 'Birth Certificate No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 22, section: 'STUDENT INFORMATION' },
      citizenship_no: { label_en: 'Citizenship No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 23, section: 'STUDENT INFORMATION' },
      national_id_no: { label_en: 'National Id No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 24, section: 'STUDENT INFORMATION' },
      enquiry_no: { label_en: 'Enquiry/Registration No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 25, section: 'STUDENT INFORMATION' },
      referral_code: { label_en: 'Referral Code', is_visible: true, is_mandatory: false, can_edit: true, order_no: 26, section: 'STUDENT INFORMATION' },
      remarks: { label_en: 'Remarks', is_visible: true, is_mandatory: false, can_edit: true, order_no: 27, section: 'STUDENT INFORMATION' },

      class_id: { label_en: 'Class/Program', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'ACADEMIC DETAILS' },
      section_id: { label_en: 'Section', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'ACADEMIC DETAILS' },
      roll_no: { label_en: 'Roll No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'ACADEMIC DETAILS' },
      admit_date: { label_en: 'Admit Date', is_visible: true, is_mandatory: true, can_edit: true, order_no: 4, section: 'ACADEMIC DETAILS' },
      academic_year: { label_en: 'Academic Year', is_visible: true, is_mandatory: true, can_edit: true, order_no: 5, section: 'ACADEMIC DETAILS' },
      is_new_student: { label_en: 'Is New Student?', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'ACADEMIC DETAILS' },
      student_type: { label_en: 'Student Type', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'ACADEMIC DETAILS' },
      medium: { label_en: 'Medium', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'ACADEMIC DETAILS' },
      house_name: { label_en: 'House Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 9, section: 'ACADEMIC DETAILS' },
      house_dress: { label_en: 'House Dress', is_visible: true, is_mandatory: false, can_edit: true, order_no: 10, section: 'ACADEMIC DETAILS' },
      transport_point: { label_en: 'Transport Point', is_visible: true, is_mandatory: false, can_edit: true, order_no: 11, section: 'ACADEMIC DETAILS' },
      boarders_type: { label_en: 'Boarders Type', is_visible: true, is_mandatory: false, can_edit: true, order_no: 12, section: 'ACADEMIC DETAILS' },
      board_name: { label_en: 'Select Board', is_visible: true, is_mandatory: false, can_edit: true, order_no: 13, section: 'ACADEMIC DETAILS' },
      board_reg_no: { label_en: 'Board Regd. No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 14, section: 'ACADEMIC DETAILS' },
      enroll_no: { label_en: 'Enroll No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 15, section: 'ACADEMIC DETAILS' },
      rfid_card_no: { label_en: 'RFID Card No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 16, section: 'ACADEMIC DETAILS' },
      ems_id: { label_en: 'EMS Id', is_visible: true, is_mandatory: false, can_edit: true, order_no: 17, section: 'ACADEMIC DETAILS' },
      ledger_pana_no: { label_en: 'Ledger Pana No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 18, section: 'ACADEMIC DETAILS' },
      first_admission_class: { label_en: 'Class Of 1st Admission', is_visible: true, is_mandatory: false, can_edit: true, order_no: 19, section: 'ACADEMIC DETAILS' },

      father_name: { label_en: 'Father Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'PARENT DETAILS' },
      father_profession: { label_en: 'Father Profession', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'PARENT DETAILS' },
      father_contact: { label_en: 'Father Contact', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'PARENT DETAILS' },
      father_email: { label_en: 'Father Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'PARENT DETAILS' },
      father_income: { label_en: 'Father Annual Income', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'PARENT DETAILS' },
      mother_name: { label_en: 'Mother Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'PARENT DETAILS' },
      mother_profession: { label_en: 'Mother Profession', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'PARENT DETAILS' },
      mother_contact: { label_en: 'Mother Contact', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'PARENT DETAILS' },
      mother_email: { label_en: 'Mother Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 9, section: 'PARENT DETAILS' },
      mother_income: { label_en: 'Mother Annual Income', is_visible: true, is_mandatory: false, can_edit: true, order_no: 10, section: 'PARENT DETAILS' },
      family_type: { label_en: 'Family Type', is_visible: true, is_mandatory: false, can_edit: true, order_no: 11, section: 'PARENT DETAILS' },

      guardian_type: { label_en: 'Guardian Type', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'GUARDIAN DETAILS' },
      guardian_name: { label_en: 'Guardian Name', is_visible: true, is_mandatory: true, can_edit: true, order_no: 2, section: 'GUARDIAN DETAILS' },
      guardian_relation: { label_en: 'Guardian Relation', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'GUARDIAN DETAILS' },
      guardian_profession: { label_en: 'Guardian Profession', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'GUARDIAN DETAILS' },
      guardian_contact: { label_en: 'Guardian Contact', is_visible: true, is_mandatory: true, can_edit: true, order_no: 5, section: 'GUARDIAN DETAILS' },
      guardian_email: { label_en: 'Guardian Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'GUARDIAN DETAILS' },
      guardian_address: { label_en: 'Guardian Address', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'GUARDIAN DETAILS' },
      donor_name: { label_en: 'Donor Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'GUARDIAN DETAILS' },

      perm_address: { label_en: 'Permanent Address', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'ADDRESS DETAILS' },
      perm_province: { label_en: 'Permanent Province', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'ADDRESS DETAILS' },
      perm_district: { label_en: 'Permanent District', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'ADDRESS DETAILS' },
      perm_local_level: { label_en: 'Permanent Local Level', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'ADDRESS DETAILS' },
      perm_ward: { label_en: 'Permanent Ward', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'ADDRESS DETAILS' },
      perm_street: { label_en: 'Permanent Street', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'ADDRESS DETAILS' },
      perm_house_no: { label_en: 'Permanent House No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'ADDRESS DETAILS' },
      curr_address: { label_en: 'Current Address', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'ADDRESS DETAILS' },
      curr_province: { label_en: 'Current Province', is_visible: true, is_mandatory: false, can_edit: true, order_no: 9, section: 'ADDRESS DETAILS' },
      curr_district: { label_en: 'Current District', is_visible: true, is_mandatory: false, can_edit: true, order_no: 10, section: 'ADDRESS DETAILS' },
      curr_local_level: { label_en: 'Current Local Level', is_visible: true, is_mandatory: false, can_edit: true, order_no: 11, section: 'ADDRESS DETAILS' },
      curr_ward: { label_en: 'Current Ward', is_visible: true, is_mandatory: false, can_edit: true, order_no: 12, section: 'ADDRESS DETAILS' },
      curr_street: { label_en: 'Current Street', is_visible: true, is_mandatory: false, can_edit: true, order_no: 13, section: 'ADDRESS DETAILS' },
      curr_house_no: { label_en: 'Current House No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 14, section: 'ADDRESS DETAILS' },
      curr_country: { label_en: 'Current Country', is_visible: true, is_mandatory: false, can_edit: true, order_no: 15, section: 'ADDRESS DETAILS' },

      passout_class: { label_en: 'Passout Class', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'PAST ACADEMIC INFO' },
      passout_symbol_no: { label_en: 'Passout Symbol No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'PAST ACADEMIC INFO' },
      passout_gpa: { label_en: 'Passout GPA', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'PAST ACADEMIC INFO' },
      passout_grade: { label_en: 'Passout Grade', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'PAST ACADEMIC INFO' },
      passout_remarks: { label_en: 'Passout Remarks', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'PAST ACADEMIC INFO' }
    }
  },
  teacher_registration: {
    fields: {
      // ── EMPLOYEE INFORMATION ──
      id: { label_en: 'Employee Id', is_visible: true, is_mandatory: false, can_edit: false, order_no: 1, section: 'EMPLOYEE INFORMATION' },
      code: { label_en: 'Employee Code', is_visible: true, is_mandatory: true, can_edit: false, order_no: 2, section: 'EMPLOYEE INFORMATION' },
      enrollNo: { label_en: 'Enroll Number', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'EMPLOYEE INFORMATION' },
      firstName: { label_en: 'First Name', is_visible: true, is_mandatory: true, can_edit: true, order_no: 4, section: 'EMPLOYEE INFORMATION' },
      middleName: { label_en: 'Middle Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'EMPLOYEE INFORMATION' },
      lastName: { label_en: 'Last Name', is_visible: true, is_mandatory: true, can_edit: true, order_no: 6, section: 'EMPLOYEE INFORMATION' },
      firstNameNp: { label_en: 'पहिलो नाम', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'EMPLOYEE INFORMATION' },
      middleNameNp: { label_en: 'बीचको नाम', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'EMPLOYEE INFORMATION' },
      lastNameNp: { label_en: 'थर', is_visible: true, is_mandatory: false, can_edit: true, order_no: 9, section: 'EMPLOYEE INFORMATION' },
      gender: { label_en: 'Gender', is_visible: true, is_mandatory: true, can_edit: true, order_no: 10, section: 'EMPLOYEE INFORMATION' },
      dobBS: { label_en: 'Date of Birth (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 11, section: 'EMPLOYEE INFORMATION' },
      dobAD: { label_en: 'Date of Birth (AD)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 12, section: 'EMPLOYEE INFORMATION' },
      bloodGroup: { label_en: 'Blood Group', is_visible: true, is_mandatory: false, can_edit: true, order_no: 13, section: 'EMPLOYEE INFORMATION' },
      religion: { label_en: 'Religion', is_visible: true, is_mandatory: false, can_edit: true, order_no: 14, section: 'EMPLOYEE INFORMATION' },
      janajati: { label_en: 'Is Disadvantaged Janajati?', is_visible: true, is_mandatory: false, can_edit: true, order_no: 15, section: 'EMPLOYEE INFORMATION' },
      caste: { label_en: 'Caste / Ethnicity', is_visible: true, is_mandatory: false, can_edit: true, order_no: 16, section: 'EMPLOYEE INFORMATION' },
      nationality: { label_en: 'Nationality', is_visible: true, is_mandatory: false, can_edit: true, order_no: 17, section: 'EMPLOYEE INFORMATION' },

      // ── CONTACT & PERSONAL ──
      phone: { label_en: 'Personal Contact No.', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'CONTACT & PERSONAL' },
      officePhone: { label_en: 'Office Contact No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'CONTACT & PERSONAL' },
      personalEmail: { label_en: 'Personal Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'CONTACT & PERSONAL' },
      officeEmail: { label_en: 'Official Email', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'CONTACT & PERSONAL' },
      maritalStatus: { label_en: 'Marital Status', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'CONTACT & PERSONAL' },
      spouseName: { label_en: 'Spouse Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'CONTACT & PERSONAL' },
      spousePhone: { label_en: 'Spouse Contact No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'CONTACT & PERSONAL' },
      anniversary: { label_en: 'Anniversary Date (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'CONTACT & PERSONAL' },

      // ── FAMILY DETAILS ──
      fatherName: { label_en: 'Father Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'FAMILY DETAILS' },
      fatherPhone: { label_en: 'Father Contact No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'FAMILY DETAILS' },
      motherName: { label_en: 'Mother Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'FAMILY DETAILS' },
      motherPhone: { label_en: 'Mother Contact No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'FAMILY DETAILS' },
      grandFatherName: { label_en: 'Grand Father Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'FAMILY DETAILS' },

      // ── QUALIFICATION (standalone field, not wrapped in a section check in the UI) ──
      qualification: { label_en: 'Qualification', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'QUALIFICATION' },

      // ── PERSONAL IDS & DOCUMENTS ──
      panId: { label_en: 'Pan Id', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'PERSONAL IDS & DOCUMENTS' },
      citizenshipNo: { label_en: 'Citizenship No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'PERSONAL IDS & DOCUMENTS' },
      citizenshipIssueDate: { label_en: 'Citizenship Issue Date (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'PERSONAL IDS & DOCUMENTS' },
      citizenshipIssuePlace: { label_en: 'Citizenship Issue Place', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'PERSONAL IDS & DOCUMENTS' },
      licenseNo: { label_en: 'Driving Licence No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'PERSONAL IDS & DOCUMENTS' },
      licenseIssueDate: { label_en: 'Licence Issue Date (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'PERSONAL IDS & DOCUMENTS' },
      licenseExpiryDate: { label_en: 'Licence Expiry Date (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'PERSONAL IDS & DOCUMENTS' },
      licenseIssuePlace: { label_en: 'Licence Issue Place', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'PERSONAL IDS & DOCUMENTS' },

      // ── OFFICIAL DETAILS ──
      department: { label_en: 'Department', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'OFFICIAL DETAILS' },
      designation: { label_en: 'Designation', is_visible: true, is_mandatory: true, can_edit: true, order_no: 2, section: 'OFFICIAL DETAILS' },
      category: { label_en: 'Category', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'OFFICIAL DETAILS' },
      level: { label_en: 'Level', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'OFFICIAL DETAILS' },
      isTeaching: { label_en: 'Is Teaching', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'OFFICIAL DETAILS' },
      subjectTeacher: { label_en: 'Subject Teacher', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'OFFICIAL DETAILS' },
      serviceType: { label_en: 'Service Type', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'OFFICIAL DETAILS' },
      joinDate: { label_en: 'Date of Joining (BS)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 8, section: 'OFFICIAL DETAILS' },

      // ── ADDRESS (PERMANENT) ──
      pCountry: { label_en: 'Country', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'ADDRESS (PERMANENT)' },
      pProvince: { label_en: 'Province', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'ADDRESS (PERMANENT)' },
      pDistrict: { label_en: 'District', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'ADDRESS (PERMANENT)' },
      pMunicipality: { label_en: 'Municipality/VDC', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'ADDRESS (PERMANENT)' },
      pFullAddress: { label_en: 'Full Address', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'ADDRESS (PERMANENT)' },

      // ── ADDRESS (TEMPORARY) ──
      tCountry: { label_en: 'Country', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'ADDRESS (TEMPORARY)' },
      tProvince: { label_en: 'Province', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'ADDRESS (TEMPORARY)' },
      tDistrict: { label_en: 'District', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'ADDRESS (TEMPORARY)' },
      tMunicipality: { label_en: 'Municipality/VDC', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'ADDRESS (TEMPORARY)' },

      // ── EMERGENCY & FINANCIALS ──
      emergName: { label_en: 'Person Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'EMERGENCY & FINANCIALS' },
      emergRel: { label_en: 'Relationship', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'EMERGENCY & FINANCIALS' },
      emergAddr: { label_en: 'Address', is_visible: true, is_mandatory: false, can_edit: true, order_no: 3, section: 'EMERGENCY & FINANCIALS' },
      bankName: { label_en: 'Bank Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 4, section: 'EMERGENCY & FINANCIALS' },
      bankBranch: { label_en: 'Branch', is_visible: true, is_mandatory: false, can_edit: true, order_no: 5, section: 'EMERGENCY & FINANCIALS' },
      bankAccNo: { label_en: 'Account No.', is_visible: true, is_mandatory: false, can_edit: true, order_no: 6, section: 'EMERGENCY & FINANCIALS' },
      bankAccName: { label_en: 'Account Name', is_visible: true, is_mandatory: false, can_edit: true, order_no: 7, section: 'EMERGENCY & FINANCIALS' }
    }
  },
  billing_setup: {
    fields: {
      fee_name: { label_en: 'Fee Name (e.g. Tuition)', is_visible: true, is_mandatory: true, can_edit: true, order_no: 1, section: 'FEE CATEGORIES' },
      amount: { label_en: 'Base Amount', is_visible: true, is_mandatory: true, can_edit: true, order_no: 2, section: 'FEE CATEGORIES' },
      frequency: { label_en: 'Frequency (Monthly/Yearly)', is_visible: true, is_mandatory: true, can_edit: true, order_no: 3, section: 'FEE CATEGORIES' },

      tax_pc: { label_en: 'Tax Percentage (%)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 1, section: 'TAX & DISCOUNTS' },
      discount_limit: { label_en: 'Max Discount Allowed (%)', is_visible: true, is_mandatory: false, can_edit: true, order_no: 2, section: 'TAX & DISCOUNTS' }
    }
  }
};

// ── GET /api/config/form/:formName — get field visibility config for a form ──
router.get('/form/:formName', async (req, res) => {
  try {
    const { formName } = req.params;
    const [rows] = await db.query(
      'SELECT field_key, is_visible, is_mandatory, label_en, section, order_no, can_edit FROM form_config WHERE form_name = ?',
      [formName]
    );

    const fields = {};
    rows.forEach(r => {
      fields[r.field_key] = {
        is_visible: r.is_visible === 1,
        is_mandatory: r.is_mandatory === 1,
        label_en: r.label_en || '',
        section: r.section || '',
        order_no: r.order_no || 0,
        can_edit: r.can_edit === 1
      };
    });

    const defaultConfig = DEFAULT_FORM_CONFIGS[formName];
    if (defaultConfig) {
      // Merge: add default fields if they don't exist in the database yet
      Object.keys(defaultConfig.fields).forEach(key => {
        if (!fields[key]) {
          fields[key] = {
            is_visible: defaultConfig.fields[key].is_visible,
            is_mandatory: defaultConfig.fields[key].is_mandatory,
            label_en: defaultConfig.fields[key].label_en,
            section: defaultConfig.fields[key].section,
            order_no: defaultConfig.fields[key].order_no,
            can_edit: defaultConfig.fields[key].can_edit !== false
          };
        }
      });
    }

    res.json({ form_name: formName, fields });
  } catch (err) {
    // Table may not exist yet — return default configuration if we have it
    if (err.code === 'ER_NO_SUCH_TABLE' || err.message?.includes('form_config')) {
      const defaultConfig = DEFAULT_FORM_CONFIGS[req.params.formName];
      return res.json({
        form_name: req.params.formName,
        fields: defaultConfig ? defaultConfig.fields : {}
      });
    }
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/config/form/:formName — save field visibility config ─────────────
router.put('/form/:formName', requireRole('admin', 'superadmin'), async (req, res) => {
  const { formName } = req.params;
  const { fields } = req.body;
  if (!Array.isArray(fields)) return res.status(400).json({ error: 'fields must be an array' });

  try {
    for (const f of fields) {
      await db.query(
        `INSERT INTO form_config (form_name, field_key, is_visible, is_mandatory, label_en, section, order_no, can_edit)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           is_visible = VALUES(is_visible),
           is_mandatory = VALUES(is_mandatory),
           label_en = VALUES(label_en),
           section = VALUES(section),
           order_no = VALUES(order_no),
           can_edit = VALUES(can_edit)`,
        [
          formName,
          f.field_key,
          f.is_visible ? 1 : 0,
          f.is_mandatory ? 1 : 0,
          f.label_en || '',
          f.section || '',
          f.order_no || 0,
          f.can_edit ? 1 : 0
        ]
      );
    }
    res.json({ success: true });
  } catch (err) {
    if (err.code === 'ER_NO_SUCH_TABLE') {
      return res.json({ success: true, message: 'form_config table not yet created — run migration' });
    }
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;