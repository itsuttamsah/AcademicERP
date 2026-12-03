// backend/routes/communication/announcements.js
// CRUD API for Communication → Announcements
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../../mysqlClient");
const { requireRole } = require("../../middleware/authorize");
const { safeAttachmentFilter } = require("../../utils/uploadFilter");

// comm_announcements.created_by_teacher_id may not exist on older installs —
// same guarded-ALTER pattern used for student_remarks.subject_id. Needed for
// correct ownership checks (author_name alone is fragile — name collisions,
// renames — so Teacher-role edit/delete permission is checked against this
// instead of matching display names).
async function ensureAnnouncementsSchema() {
  await db
    .query(
      `ALTER TABLE comm_announcements ADD COLUMN created_by_teacher_id INT DEFAULT NULL`,
    )
    .catch(() => {});
}
ensureAnnouncementsSchema();

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "announcements");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = `announcement-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safe);
  },
});

const upload = multer({
  storage,
  fileFilter: safeAttachmentFilter,
  limits: { fileSize: 15 * 1024 * 1024 },
});

// ── POST /api/announcements/upload ───────────────────────────────────────────
router.post("/upload", requireRole("admin", "superadmin", "coordinator", "teacher"), upload.single("file"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const fileUrl = `/uploads/announcements/${req.file.filename}`;
    res.json({
      url: fileUrl,
      filename: req.file.originalname,
      size: req.file.size,
    });
  } catch (err) {
    console.error("[Announcements] POST /upload error:", err);
    res.status(500).json({ error: "File upload failed" });
  }
});

const VALID_CATEGORIES = [
  "Academic",
  "Examination",
  "Holiday",
  "Event",
  "Placement",
  "Scholarship",
  "Emergency",
  "General",
  "Fee",
];

// ── GET /api/announcements ────────────────────────────────────────────────────
// Query params: category, search, page, limit
// Returns the class NAMES (not sections — target_audience only operates at
// class-name granularity, matching how the admin UI populates its target
// dropdown from /api/classes) that a teacher actually teaches.
async function getTeacherClassNames(tid) {
  const [rows] = await db.query(
    `
    SELECT DISTINCT c.name FROM classes c WHERE c.id IN (
      SELECT cs.class_id FROM class_schedule_entries cse
        JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cse.teacher_id = ?
      UNION
      SELECT cs.class_id FROM class_schedule_optionals cso
        JOIN class_schedule_entries cse ON cse.id = cso.entry_id
        JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cso.teacher_id = ?
    )
  `,
    [tid, tid],
  );
  return rows.map((r) => r.name);
}

router.get("/", async (req, res) => {
  try {
    const { category, search, page = 1, limit = 25 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where = [];
    let params = [];

    if (category && category !== "All") {
      where.push("category = ?");
      params.push(category);
    }
    if (search) {
      where.push("(title LIKE ? OR author_name LIKE ? OR content LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    // Teacher only sees institution/teacher-wide announcements plus ones
    // targeted at their own classes (or authored by themselves). Everyone
    // else (admin/coordinator/accountant) sees the full unfiltered list.
    if (req.user?.role === "teacher") {
      const tid = req.user.teacher_id;
      const classNames = await getTeacherClassNames(tid);
      const audiences = ["Entire Institution", "All Teachers", ...classNames];
      const placeholders = audiences.map(() => "?").join(",");
      where.push(
        `(target_audience IN (${placeholders}) OR created_by_teacher_id = ?)`,
      );
      params.push(...audiences, tid);
    }

    const whereClause = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [rows] = await db.query(
      `SELECT * FROM comm_announcements ${whereClause}
       ORDER BY is_pinned DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset],
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) as total FROM comm_announcements ${whereClause}`,
      params,
    );

    res.json({
      data: rows,
      total,
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (err) {
    console.error("[Announcements] GET /:", err.message);
    res.status(500).json({ error: "Failed to fetch announcements" });
  }
});

// ── GET /api/announcements/:id ────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT * FROM comm_announcements WHERE id = ?",
      [req.params.id],
    );
    if (!rows.length)
      return res.status(404).json({ error: "Announcement not found" });

    // Increment view count (fire-and-forget)
    db.query(
      "UPDATE comm_announcements SET views_count = views_count + 1 WHERE id = ?",
      [req.params.id],
    );

    res.json(rows[0]);
  } catch (err) {
    console.error("[Announcements] GET /:id:", err.message);
    res.status(500).json({ error: "Failed to fetch announcement" });
  }
});

// ── POST /api/announcements ───────────────────────────────────────────────────
router.post("/", requireRole("admin", "superadmin", "coordinator", "teacher"), async (req, res) => {
  try {
    let {
      title,
      category,
      target_audience,
      publish_date,
      expiry_date,
      author_name,
      content,
      attachment_url,
      is_pinned,
    } = req.body;

    if (!title || !title.trim())
      return res.status(400).json({ error: "Title is required" });
    if (!publish_date)
      return res.status(400).json({ error: "Publish date is required" });
    if (!content || !content.trim())
      return res.status(400).json({ error: "Content is required" });

    // Portal roles: teacher/coordinator can only announce to their classes.
    // Accountant must use 'Fee' category only. Pinning is admin-only.
    let createdByTeacherId = null;
    if (req.user?.role === "teacher") {
      const tid = req.user.teacher_id;
      const classNames = await getTeacherClassNames(tid);
      if (!target_audience || !classNames.includes(target_audience)) {
        return res
          .status(403)
          .json({ error: "You can only announce to a class you teach" });
      }
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Teacher";
      is_pinned = false;
      createdByTeacherId = tid;
    } else if (req.user?.role === "coordinator") {
      const tid = req.user.teacher_id;
      // Coordinator: get their assigned classes from assign_coordinator_sections
      const [coordClasses] = await db.query(
        `
        SELECT DISTINCT c.name FROM classes c
        JOIN assign_coordinator_sections acs ON acs.class_id = c.id
        JOIN assign_coordinators ac ON ac.id = acs.coordinator_id
        WHERE ac.teacher_id = ?`,
        [tid],
      );
      const classNames = coordClasses.map((r) => r.name);
      if (!target_audience || !classNames.includes(target_audience)) {
        return res
          .status(403)
          .json({ error: "You can only announce to classes you coordinate" });
      }
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Coordinator";
      is_pinned = false;
      createdByTeacherId = tid;
    } else if (req.user?.role === "accountant") {
      const tid = req.user.teacher_id;
      category = "Fee"; // enforce Fee category
      is_pinned = false;
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Accountant";
      createdByTeacherId = tid;
    }

    const [result] = await db.query(
      `INSERT INTO comm_announcements
         (title, category, target_audience, publish_date, expiry_date, author_name, content, attachment_url, is_pinned, created_by_teacher_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title.trim(),
        category || "General",
        target_audience || "Entire Institution",
        publish_date,
        expiry_date || null,
        author_name || "",
        content.trim(),
        attachment_url || null,
        is_pinned ? 1 : 0,
        createdByTeacherId,
      ],
    );

    const [created] = await db.query(
      "SELECT * FROM comm_announcements WHERE id = ?",
      [result.insertId],
    );
    res.status(201).json(created[0]);
  } catch (err) {
    console.error("[Announcements] POST /:", err.message);
    res.status(500).json({ error: "Failed to create announcement" });
  }
});

// ── PUT /api/announcements/:id ────────────────────────────────────────────────
router.put("/:id", requireRole("admin", "superadmin", "coordinator", "teacher"), async (req, res) => {
  try {
    let {
      title,
      category,
      target_audience,
      publish_date,
      expiry_date,
      author_name,
      content,
      attachment_url,
      is_pinned,
    } = req.body;

    if (!title || !title.trim())
      return res.status(400).json({ error: "Title is required" });
    if (!publish_date)
      return res.status(400).json({ error: "Publish date is required" });
    if (!content || !content.trim())
      return res.status(400).json({ error: "Content is required" });

    if (req.user?.role === "teacher") {
      const tid = req.user.teacher_id;
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== tid) {
        return res
          .status(403)
          .json({ error: "You can only edit your own announcements" });
      }
      const classNames = await getTeacherClassNames(tid);
      if (!target_audience || !classNames.includes(target_audience)) {
        return res
          .status(403)
          .json({ error: "You can only announce to a class you teach" });
      }
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Teacher";
      is_pinned = false;
    } else if (req.user?.role === "coordinator") {
      const tid = req.user.teacher_id;
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== tid) {
        return res
          .status(403)
          .json({ error: "You can only edit your own announcements" });
      }
      const [coordClasses] = await db.query(
        `
        SELECT DISTINCT c.name FROM classes c
        JOIN assign_coordinator_sections acs ON acs.class_id = c.id
        JOIN assign_coordinators ac ON ac.id = acs.coordinator_id
        WHERE ac.teacher_id = ?`,
        [tid],
      );
      const classNames = coordClasses.map((r) => r.name);
      if (!target_audience || !classNames.includes(target_audience)) {
        return res
          .status(403)
          .json({ error: "You can only announce to classes you coordinate" });
      }
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Coordinator";
      is_pinned = false;
    } else if (req.user?.role === "accountant") {
      const tid = req.user.teacher_id;
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== tid) {
        return res
          .status(403)
          .json({ error: "You can only edit your own announcements" });
      }
      category = "Fee";
      is_pinned = false;
      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      author_name =
        `${teacher?.first_name || ""} ${teacher?.last_name || ""}`.trim() ||
        "Accountant";
    } else if (req.user?.role === "admin") {
      // Admin can only edit announcements Admin itself created. A teacher/
      // coordinator/accountant-authored announcement (created_by_teacher_id
      // is set) is editable only by that creator, per the ownership checks
      // above — Admin included, no exception.
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== null) {
        return res.status(403).json({
          error:
            "This announcement was created by a teacher and can only be edited by them",
        });
      }
    }

    const [result] = await db.query(
      `UPDATE comm_announcements SET
         title = ?, category = ?, target_audience = ?, publish_date = ?,
         expiry_date = ?, author_name = ?, content = ?, attachment_url = ?, is_pinned = ?
       WHERE id = ?`,
      [
        title.trim(),
        category || "General",
        target_audience || "Entire Institution",
        publish_date,
        expiry_date || null,
        author_name || "",
        content.trim(),
        attachment_url || null,
        is_pinned ? 1 : 0,
        req.params.id,
      ],
    );

    if (result.affectedRows === 0)
      return res.status(404).json({ error: "Announcement not found" });

    const [updated] = await db.query(
      "SELECT * FROM comm_announcements WHERE id = ?",
      [req.params.id],
    );
    res.json(updated[0]);
  } catch (err) {
    console.error("[Announcements] PUT /:id:", err.message);
    res.status(500).json({ error: "Failed to update announcement" });
  }
});

// ── PUT /api/announcements/:id/pin ────────────────────────────────────────────
router.put("/:id/pin", requireRole("admin", "superadmin", "coordinator"), async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT is_pinned FROM comm_announcements WHERE id = ?",
      [req.params.id],
    );
    if (!rows.length) return res.status(404).json({ error: "Not found" });

    const newPin = rows[0].is_pinned ? 0 : 1;
    await db.query("UPDATE comm_announcements SET is_pinned = ? WHERE id = ?", [
      newPin,
      req.params.id,
    ]);
    res.json({ is_pinned: newPin });
  } catch (err) {
    console.error("[Announcements] PUT /:id/pin:", err.message);
    res.status(500).json({ error: "Failed to toggle pin" });
  }
});

// ── DELETE /api/announcements/:id ─────────────────────────────────────────────
router.delete("/:id", requireRole("admin", "superadmin", "coordinator", "teacher"), async (req, res) => {
  try {
    if (
      req.user?.role === "teacher" ||
      req.user?.role === "coordinator" ||
      req.user?.role === "accountant"
    ) {
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== req.user.teacher_id) {
        return res
          .status(403)
          .json({ error: "You can only delete your own announcements" });
      }
    } else if (req.user?.role === "admin") {
      // Admin can only delete announcements Admin itself created — a
      // teacher/coordinator/accountant-authored one is theirs to remove.
      const [[existing]] = await db.query(
        "SELECT created_by_teacher_id FROM comm_announcements WHERE id = ?",
        [req.params.id],
      );
      if (!existing)
        return res.status(404).json({ error: "Announcement not found" });
      if (existing.created_by_teacher_id !== null) {
        return res.status(403).json({
          error:
            "This announcement was created by a teacher and can only be deleted by them",
        });
      }
    }
    const [result] = await db.query(
      "DELETE FROM comm_announcements WHERE id = ?",
      [req.params.id],
    );
    if (result.affectedRows === 0)
      return res.status(404).json({ error: "Announcement not found" });
    res.json({ success: true });
  } catch (err) {
    console.error("[Announcements] DELETE /:id:", err.message);
    res.status(500).json({ error: "Failed to delete announcement" });
  }
});

module.exports = router;
