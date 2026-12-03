const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../../mysqlClient");
const { requireRole } = require("../../middleware/authorize");
const { safeAttachmentFilter } = require("../../utils/uploadFilter");

// Ensure left-employee tracking columns exist on older installs
(async () => {
  try {
    await db.query("ALTER TABLE teachers ADD COLUMN left_date VARCHAR(50) DEFAULT NULL").catch(() => {});
    await db.query("ALTER TABLE teachers ADD COLUMN left_remarks TEXT DEFAULT NULL").catch(() => {});
    await db.query("ALTER TABLE teachers ADD COLUMN left_document VARCHAR(255) DEFAULT NULL").catch(() => {});
  } catch (_) {}
})();

const requireAdminOrSelfTeacher = (req, res, next) => {
  const role = req.user?.role;
  if (role === "admin" || role === "superadmin") return next();
  if (
    req.user?.teacher_id &&
    String(req.user.teacher_id) === String(req.params.id)
  ) {
    return next();
  }
  return res
    .status(403)
    .json({ error: "Forbidden: Admin or account owner required." });
};

// Ensure uploads/teachers directory exists
const uploadDir = path.join(__dirname, "../../uploads/teachers");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer Storage Configuration for photos & documents
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(
      null,
      file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname),
    );
  },
});
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ALLOWED_IMAGE_EXTS = [".jpg", ".jpeg", ".png", ".webp"];

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      ALLOWED_IMAGE_TYPES.includes(file.mimetype) &&
      ALLOWED_IMAGE_EXTS.includes(ext)
    ) {
      return cb(null, true);
    }
    return cb(
      new Error(
        "Only valid image files (.jpg, .jpeg, .png, .webp) under 5MB are allowed",
      ),
    );
  },
});

// Multi-file upload configuration
const uploadFields = upload.fields([
  { name: "photo", maxCount: 1 },
  { name: "signature", maxCount: 1 },
  { name: "panPhoto", maxCount: 1 },
  { name: "citizenshipPhoto", maxCount: 1 },
  { name: "nationalIdPhoto", maxCount: 1 },
  { name: "licensePhoto", maxCount: 1 },
]);

const uploadLeftDoc = multer({
  storage,
  fileFilter: safeAttachmentFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
});

// 1. GET Next IDs
router.get("/next-ids", requireRole('admin', 'superadmin', 'coordinator'), async (req, res) => {
  try {
    const [rows] = await db.query(`SELECT MAX(id) as maxId FROM teachers`);
    const nextId = (rows[0].maxId || 0) + 1;
    const nextCode = `EMP-${String(nextId).padStart(4, "0")}`;
    res.json({ nextId, nextCode });
  } catch (err) {
    console.error("Error fetching next IDs:", err);
    res.status(500).json({ error: "Failed to fetch next IDs" });
  }
});

// 2. GET all teachers (excludes left/inactive by default; pass ?include_left=1 or ?status=... to override)
router.get("/", requireRole('admin', 'superadmin', 'coordinator', 'teacher', 'accountant'), async (req, res) => {
  try {
    const { status, include_left } = req.query;
    let query = "SELECT * FROM teachers";
    let params = [];

    if (status) {
      query += " WHERE status = ?";
      params.push(status);
    } else if (include_left !== '1' && include_left !== 'true') {
      query += " WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive'))";
    }

    const [rows] = await db.query(query, params);

    // Convert dates/files to match frontend formats
    const processedRows = rows.map((r) => {
      const toUrl = (filename) =>
        filename ? `/uploads/teachers/${filename}` : null;
      return {
        ...r,
        photo: toUrl(r.photo),
        signature: toUrl(r.signature),
        pan_photo: toUrl(r.pan_photo),
        citizenship_photo: toUrl(r.citizenship_photo),
        national_id_photo: toUrl(r.national_id_photo),
        license_photo: toUrl(r.license_photo),
        left_document: toUrl(r.left_document),
      };
    });

    res.json(processedRows);
  } catch (err) {
    console.error("Error fetching teachers:", err);
    res.status(500).json({ error: "Failed to fetch teachers" });
  }
});
// 3. GET teacher's schedule assignments
router.get("/:id/assignments", requireRole('admin', 'superadmin', 'coordinator', 'teacher', 'accountant'), async (req, res) => {
  try {
    const teacherId = req.params.id;
    const [rows] = await db.query(
      `
            SELECT DISTINCT
              cs.class_id, cs.section_id,
              c.name AS class_name, s.name AS section_name,
              cse.subject_id, sub.subject_name
            FROM class_schedules cs
            JOIN class_schedule_entries cse ON cse.schedule_id = cs.id
            JOIN classes c ON c.id = cs.class_id
            LEFT JOIN sections s ON s.id = cs.section_id
            JOIN subjects sub ON sub.id = cse.subject_id
            WHERE cse.teacher_id = ?
            
            UNION
            
            SELECT DISTINCT
              cs.class_id, cs.section_id,
              c.name AS class_name, s.name AS section_name,
              cso.subject_id, sub.subject_name
            FROM class_schedules cs
            JOIN class_schedule_entries cse ON cse.schedule_id = cs.id
            JOIN class_schedule_optionals cso ON cso.entry_id = cse.id
            JOIN classes c ON c.id = cs.class_id
            LEFT JOIN sections s ON s.id = cs.section_id
            JOIN subjects sub ON sub.id = cso.subject_id
            WHERE cso.teacher_id = ?
        `,
      [teacherId, teacherId],
    );

    res.json(rows);
  } catch (err) {
    console.error("Error fetching teacher assignments:", err);
    res.status(500).json({ error: "Failed to fetch teacher assignments" });
  }
});

// Helper for mapping frontend keys to db snake_case
const mapToDBFields = (body, files = {}) => {
  // Collect paths
  const photo = files.photo ? files.photo[0].filename : body.photo;
  const signature = files.signature
    ? files.signature[0].filename
    : body.signature;
  const panPhoto = files.panPhoto ? files.panPhoto[0].filename : body.panPhoto;
  const citizenshipPhoto = files.citizenshipPhoto
    ? files.citizenshipPhoto[0].filename
    : body.citizenshipPhoto;
  const nationalIdPhoto = files.nationalIdPhoto
    ? files.nationalIdPhoto[0].filename
    : body.nationalIdPhoto;
  const licensePhoto = files.licensePhoto
    ? files.licensePhoto[0].filename
    : body.licensePhoto;

  return {
    employee_id: body.id || body.employee_id,
    employee_code: body.code || body.employee_code,
    enroll_no: body.enrollNo || body.enroll_no || "0",
    first_name: body.firstName || body.first_name,
    middle_name: body.middleName || body.middle_name,
    last_name: body.lastName || body.last_name,
    first_name_np: body.firstNameNp || body.first_name_np,
    middle_name_np: body.middleNameNp || body.middle_name_np,
    last_name_np: body.lastNameNp || body.last_name_np,
    gender: body.gender,
    dob_bs: body.dobBS || body.dob_bs,
    dob_ad: body.dobAD || body.dob_ad,
    blood_group: body.bloodGroup || body.blood_group,
    religion: body.religion,
    janajati: body.janajati === "true" || body.janajati === true ? 1 : 0,
    caste: body.caste,
    nationality: body.nationality,

    contact_no: body.phone || body.contact_no,
    office_phone: body.officePhone || body.office_phone,
    personal_email: body.personalEmail || body.personal_email,
    office_email: body.officeEmail || body.office_email,

    marital_status: body.maritalStatus || body.marital_status,
    spouse_name: body.spouseName || body.spouse_name,
    spouse_phone: body.spousePhone || body.spouse_phone,
    anniversary: body.anniversary,

    father_name: body.fatherName || body.father_name,
    father_phone: body.fatherPhone || body.father_phone,
    mother_name: body.motherName || body.mother_name,
    mother_phone: body.motherPhone || body.mother_phone,
    grand_father_name: body.grandFatherName || body.grand_father_name,

    qualification: body.qualification,

    pan_id: body.panId || body.pan_id,
    citizenship_no: body.citizenshipNo || body.citizenship_no,
    citizenship_issue_date:
      body.citizenshipIssueDate || body.citizenship_issue_date,
    citizenship_issue_place:
      body.citizenshipIssuePlace || body.citizenship_issue_place,
    license_no: body.licenseNo || body.license_no,
    license_issue_date: body.licenseIssueDate || body.license_issue_date,
    license_expiry_date: body.licenseExpiryDate || body.license_expiry_date,
    license_issue_place: body.licenseIssuePlace || body.license_issue_place,
    passport_no: body.passportNo || body.passport_no,
    passport_issue_date: body.passportIssueDate || body.passport_issue_date,
    passport_expiry_date: body.passportExpiryDate || body.passport_expiry_date,
    passport_issue_place: body.passportIssuePlace || body.passport_issue_place,
    rfid_card_no: body.rfidCardNo || body.rfid_card_no || "0",
    national_id_no: body.nationalIdNo || body.national_id_no,

    department: body.department,
    designation: body.designation,
    category: body.category,
    level: body.level,
    is_teaching: body.isTeaching || body.is_teaching || "Yes",
    subject_teacher: body.subjectTeacher || body.subject_teacher,
    service_type: body.serviceType || body.service_type,
    join_date: body.joinDate || body.join_date,
    confirm_date: body.confirmDate || body.confirm_date,
    retirement_date: body.retirementDate || body.retirement_date,
    remote_area: body.remoteArea || body.remote_area,
    ems_id: body.emsId || body.ems_id,
    is_physical_disability:
      body.isPhysicalDisability === "true" || body.isPhysicalDisability === true
        ? 1
        : 0,
    system_user: body.systemUser || body.system_user,
    tax_role: body.taxRole || body.tax_role,

    perm_country: body.pCountry || body.perm_country || "Nepal",
    perm_province: body.pProvince || body.perm_province,
    perm_district: body.pDistrict || body.perm_district,
    perm_municipality: body.pMunicipality || body.perm_municipality,
    perm_city: body.pCity || body.perm_city,
    perm_ward: body.pWard || body.perm_ward,
    perm_street: body.pStreet || body.perm_street,
    perm_house_no: body.pHouseNo || body.perm_house_no,
    perm_address: body.pFullAddress || body.perm_address,

    temp_country: body.tCountry || body.temp_country,
    temp_province: body.tProvince || body.temp_province,
    temp_district: body.tDistrict || body.temp_district,
    temp_municipality: body.tMunicipality || body.temp_municipality,
    temp_city: body.tCity || body.temp_city,
    temp_ward: body.tWard || body.temp_ward,
    temp_street: body.tStreet || body.temp_street,
    temp_house_no: body.tHouseNo || body.temp_house_no,
    temp_address: body.tFullAddress || body.temp_address,

    emerg_name: body.emergName || body.emerg_name,
    emerg_rel: body.emergRel || body.emerg_rel,
    emerg_addr: body.emergAddr || body.emerg_addr,
    emerg_phone: body.emergPhone || body.emerg_phone,
    emerg_mobile: body.emergMobile || body.emerg_mobile,

    ssf_accession_no: body.ssfAccessionNo || body.ssf_accession_no || "0",
    ssf_no: body.ssfNo || body.ssf_no,
    cit_code: body.citCode || body.cit_code,
    cit_acc_no: body.citAccNo || body.cit_acc_no,
    cit_amount: body.citAmount || body.cit_amount,
    cit_nominee: body.citNominee || body.cit_nominee,
    cit_nominee_rel: body.citNomineeRel || body.cit_nominee_rel,
    cit_id_type: body.citIdType || body.cit_id_type,
    cit_id_no: body.citIdNo || body.cit_id_no,
    cit_id_issue_date: body.citIdIssueDate || body.cit_id_issue_date,

    bank_name: body.bankName || body.bank_name,
    bank_branch: body.bankBranch || body.bank_branch,
    bank_acc_no: body.bankAccNo || body.bank_acc_no,
    bank_acc_name: body.bankAccName || body.bank_acc_name,

    status: body.status || "active",
    left_date: body.left_date || body.leftDate || null,
    left_remarks: body.left_remarks || body.leftRemarks || null,

    photo,
    signature,
    pan_photo: panPhoto,
    citizenship_photo: citizenshipPhoto,
    national_id_photo: nationalIdPhoto,
    license_photo: licensePhoto,
  };
};

// 3. POST new teacher
router.post(
  "/",
  requireRole("admin", "superadmin"),
  uploadFields,
  async (req, res) => {
    try {
      const dbData = mapToDBFields(req.body, req.files);

      // Remove undefined values to let MySQL use defaults if necessary
      Object.keys(dbData).forEach((key) => {
        if (dbData[key] === undefined) {
          dbData[key] = null;
        }
      });

      const [result] = await db.query("INSERT INTO teachers SET ?", dbData);
      res.status(201).json({ id: result.insertId, ...dbData });
    } catch (err) {
      console.error("Error creating teacher:", err);
      res.status(500).json({ error: "Failed to create teacher" });
    }
  },
);

// Dedicated Left/Restore status update (does not overwrite unrelated profile fields or photo)
router.patch(
  "/:id/left-status",
  requireRole("admin", "superadmin"),
  uploadLeftDoc.single("leftDocument"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const nextStatus = String(req.body.status || "left").toLowerCase() === "active" ? "active" : "left";
      const updates = {
        status: nextStatus,
        left_date: nextStatus === "active" ? null : (req.body.left_date || null),
        left_remarks: nextStatus === "active" ? null : (req.body.left_remarks || null),
      };
      if (nextStatus === "active") {
        updates.left_document = null;
      } else if (req.file) {
        updates.left_document = req.file.filename;
      }
      await db.query("UPDATE teachers SET ? WHERE id = ?", [updates, id]);
      // Keep linked portal login account in sync with active/left status
      await db.query("UPDATE users SET is_active = ? WHERE teacher_id = ?", [nextStatus === "active" ? 1 : 0, id]).catch(() => {});
      res.json({ id, ...updates, message: "Employee status updated" });
    } catch (err) {
      console.error("Error updating left status:", err);
      res.status(500).json({ error: "Failed to update employee status" });
    }
  }
);

// 4. PUT update teacher
router.put(
  "/:id",
  requireAdminOrSelfTeacher,
  uploadFields,
  async (req, res) => {
    try {
      const { id } = req.params;
      const dbData = mapToDBFields(req.body, req.files);

      // Filter out fields that are undefined or shouldn't be overwritten if null and not present
      // Map from DB snake_case key -> Multer camelCase field name
      const dbToMulterField = {
        photo: "photo",
        signature: "signature",
        pan_photo: "panPhoto",
        citizenship_photo: "citizenshipPhoto",
        national_id_photo: "nationalIdPhoto",
        license_photo: "licensePhoto",
      };
      const updates = {};
      Object.keys(dbData).forEach((key) => {
        if (dbData[key] !== undefined) {
          // For files, only update if a new file was uploaded
          if (dbToMulterField[key]) {
            const multerKey = dbToMulterField[key];
            if (req.files && req.files[multerKey]) {
              updates[key] = dbData[key];
            } else if (
              dbData[key] === null ||
              dbData[key] === "null" ||
              dbData[key] === ""
            ) {
              updates[key] = null;
            }
          } else {
            updates[key] = dbData[key];
          }
        }
      });

      if (Object.keys(updates).length > 0) {
        await db.query("UPDATE teachers SET ? WHERE id = ?", [updates, id]);
      }
      res.json({ id, message: "Updated successfully" });
    } catch (err) {
      console.error("Error updating teacher:", err);
      res.status(500).json({ error: "Failed to update teacher" });
    }
  },
);

// 5. BULK update teachers (for list views)
router.put(
  "/bulk/update",
  requireRole("admin", "superadmin"),
  async (req, res) => {
    try {
      const { teachers } = req.body;
      if (!teachers || !Array.isArray(teachers)) {
        return res.status(400).json({ error: "Invalid payload" });
      }

      for (const t of teachers) {
        if (t.id) {
          const dbData = mapToDBFields(t);

          // Clean up undefined
          Object.keys(dbData).forEach((key) => {
            if (dbData[key] === undefined) delete dbData[key];
          });

          await db.query("UPDATE teachers SET ? WHERE id = ?", [dbData, t.id]);
        }
      }
      res.json({ message: "Bulk update successful" });
    } catch (err) {
      console.error("Error in bulk update:", err);
      res.status(500).json({ error: "Bulk update failed" });
    }
  },
);

// 6. GET single teacher
router.get(
  "/:id",
  requireRole("admin", "superadmin", "coordinator", "teacher", "accountant"),
  async (req, res) => {
    try {
      const [rows] = await db.query("SELECT * FROM teachers WHERE id = ?", [
        req.params.id,
      ]);
      if (rows.length === 0)
        return res.status(404).json({ error: "Not found" });

      const r = rows[0];
      const processed = {
        ...r,
        photo: r.photo ? `/uploads/teachers/${r.photo}` : null,
        signature: r.signature ? `/uploads/teachers/${r.signature}` : null,
        panPhoto: r.pan_photo ? `/uploads/teachers/${r.pan_photo}` : null,
        citizenshipPhoto: r.citizenship_photo
          ? `/uploads/teachers/${r.citizenship_photo}`
          : null,
        nationalIdPhoto: r.national_id_photo
          ? `/uploads/teachers/${r.national_id_photo}`
          : null,
        licensePhoto: r.license_photo
          ? `/uploads/teachers/${r.license_photo}`
          : null,
      };

      res.json(processed);
    } catch (err) {
      console.error("Error fetching teacher:", err);
      res.status(500).json({ error: "Failed to fetch teacher" });
    }
  },
);

// Teacher self-service: update personal fields only (no official fields)
router.put("/:id/personal", requireAdminOrSelfTeacher, async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;

    // Build dynamic update from whatever fields are sent
    const ALLOWED = [
      "contact_no",
      "alt_contact",
      "email",
      "personal_email",
      "office_email",
      "temp_address",
      "perm_address",
      "blood_group",
      "religion",
      "nationality",
      "emerg_name",
      "emerg_rel",
      "emerg_addr",
      "emerg_phone",
      "emerg_mobile",
      "gender",
      "dob_ad",
      "dob_bs",
      "marital_status",
      "qualification",
      "level",
      "category",
      "is_teaching",
      "pan_id",
      "citizenship_no",
      "bank_name",
      "bank_branch",
      "bank_acc_name",
      "bank_acc_no",
    ];

    const fields = [];
    const values = [];
    for (const key of ALLOWED) {
      if (body.hasOwnProperty(key)) {
        fields.push(`${key} = ?`);
        values.push(body[key] || null);
      }
    }

    if (fields.length === 0)
      return res.json({ success: true, message: "Nothing to update" });

    values.push(id);
    await db.query(
      `UPDATE teachers SET ${fields.join(", ")} WHERE id = ?`,
      values,
    );
    res.json({ success: true });
  } catch (err) {
    console.error("Personal update error:", err);
    res.status(500).json({ error: "Failed to update personal details" });
  }
});

// Teacher self-service: update official/employment fields.
// NOTE: employee_code and status are normally HR-controlled elsewhere in
// the app (payroll/reporting can key off employee_code, status usually
// reflects active/inactive employment) — this endpoint was intentionally
// locked until now. Opened up per explicit request; worth reconsidering
// employee_code/status specifically if self-editing those causes issues.
router.put(
  "/:id/official",
  requireRole("admin", "superadmin"),
  async (req, res) => {
    try {
      const { id } = req.params;
      const body = req.body;

      const ALLOWED = [
        "employee_code",
        "designation",
        "department",
        "join_date",
        "status",
      ];

      const fields = [];
      const values = [];
      for (const key of ALLOWED) {
        if (body.hasOwnProperty(key)) {
          fields.push(`${key} = ?`);
          values.push(body[key] || null);
        }
      }

      if (fields.length === 0)
        return res.json({ success: true, message: "Nothing to update" });

      values.push(id);
      await db.query(
        `UPDATE teachers SET ${fields.join(", ")} WHERE id = ?`,
        values,
      );
      res.json({ success: true });
    } catch (err) {
      console.error("Official details update error:", err);
      res.status(500).json({ error: "Failed to update official details" });
    }
  },
);

// Dedicated photo upload
router.post(
  "/:id/upload-photo",
  requireAdminOrSelfTeacher,
  upload.single("photo"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No photo uploaded" });
      }
      const photoFilename = req.file.filename;
      const { id } = req.params;
      await db.query(`UPDATE teachers SET photo = ? WHERE id = ?`, [
        photoFilename,
        id,
      ]);
      res.json({ success: true, photo: `/uploads/teachers/${photoFilename}` });
    } catch (err) {
      console.error("Photo upload error:", err);
      res.status(500).json({ error: "Failed to upload photo" });
    }
  },
);

module.exports = router;
