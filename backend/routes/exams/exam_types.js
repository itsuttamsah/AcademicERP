const express = require("express");
const router = express.Router();
const { z } = require("zod");
const pool = require("../../mysqlClient");
const validate = require("../../middleware/validate");
const { requireRole } = require("../../middleware/authorize");

// ==========================================
// 1. Zod Validation Schemas
// ==========================================
const examTypePayloadSchema = z.object({
  name: z.string().trim().min(1, "Exam name is required").max(100),
  display_name: z.string().trim().max(100).optional().nullable().default(""),
  order_no: z
    .union([z.number(), z.string().transform(Number)])
    .optional()
    .default(0),
  result_date: z.string().trim().max(50).optional().nullable().default(""),
  result_time: z.string().trim().max(50).optional().nullable().default(""),
  classwise_result: z
    .union([z.boolean(), z.number().transform((v) => Boolean(v))])
    .optional()
    .default(false),
  is_active: z
    .union([z.boolean(), z.number().transform((v) => Boolean(v))])
    .optional()
    .default(true),
  display_year_bs: z.string().trim().max(50).optional().nullable().default(""),
  display_year_ad: z.string().trim().max(50).optional().nullable().default(""),
  teacher_deadline_date: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(""),
  teacher_deadline_time: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(""),
  admin_deadline_date: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(""),
  admin_deadline_time: z
    .string()
    .trim()
    .max(50)
    .optional()
    .nullable()
    .default(""),
  for_pre_student: z
    .union([z.boolean(), z.number().transform((v) => Boolean(v))])
    .optional()
    .default(false),
  for_online_exam: z
    .union([z.boolean(), z.number().transform((v) => Boolean(v))])
    .optional()
    .default(false),
  academic_year: z
    .union([z.string(), z.number()])
    .optional()
    .nullable()
    .default(""),
});

const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d+$/, "Invalid exam type ID parameter")
    .transform(Number),
});

// ==========================================
// 2. Route Handlers
// ==========================================

/**
 * GET /api/exam-types
 * Retrieves all exam types with optional academic_year filter.
 */
router.get("/", async (req, res, next) => {
  try {
    const { academic_year } = req.query;
    let query = "SELECT * FROM exam_types";
    const params = [];
    if (academic_year) {
      query += " WHERE academic_year = ?";
      params.push(academic_year);
    }
    query += " ORDER BY order_no ASC, id ASC";
    const [rows] = await pool.query(query, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/exam-types
 * Creates a new exam type.
 */
router.post(
  "/",
  requireRole("admin", "superadmin", "coordinator"),
  validate(examTypePayloadSchema),
  async (req, res, next) => {
    try {
      const {
        name,
        display_name,
        order_no,
        result_date,
        result_time,
        classwise_result,
        is_active,
        display_year_bs,
        display_year_ad,
        teacher_deadline_date,
        teacher_deadline_time,
        admin_deadline_date,
        admin_deadline_time,
        for_pre_student,
        for_online_exam,
        academic_year,
      } = req.body;

      const [result] = await pool.query(
        `INSERT INTO exam_types
        (name, display_name, order_no, result_date, result_time, classwise_result, is_active,
         display_year_bs, display_year_ad, teacher_deadline_date, teacher_deadline_time,
         admin_deadline_date, admin_deadline_time, for_pre_student, for_online_exam, academic_year)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          name,
          display_name || "",
          order_no || 0,
          result_date || "",
          result_time || "",
          classwise_result ? 1 : 0,
          is_active ? 1 : 0,
          display_year_bs || "",
          display_year_ad || "",
          teacher_deadline_date || "",
          teacher_deadline_time || "",
          admin_deadline_date || "",
          admin_deadline_time || "",
          for_pre_student ? 1 : 0,
          for_online_exam ? 1 : 0,
          academic_year || "",
        ],
      );

      const [rows] = await pool.query("SELECT * FROM exam_types WHERE id = ?", [
        result.insertId,
      ]);
      res.status(201).json(rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/exam-types/:id
 * Updates an existing exam type.
 */
router.put(
  "/:id",
  requireRole("admin", "superadmin", "coordinator"),
  validate(idParamSchema, "params"),
  validate(examTypePayloadSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const {
        name,
        display_name,
        order_no,
        result_date,
        result_time,
        classwise_result,
        is_active,
        display_year_bs,
        display_year_ad,
        teacher_deadline_date,
        teacher_deadline_time,
        admin_deadline_date,
        admin_deadline_time,
        for_pre_student,
        for_online_exam,
        academic_year,
      } = req.body;

      await pool.query(
        `UPDATE exam_types SET
          name=?, display_name=?, order_no=?, result_date=?, result_time=?,
          classwise_result=?, is_active=?, display_year_bs=?, display_year_ad=?,
          teacher_deadline_date=?, teacher_deadline_time=?,
          admin_deadline_date=?, admin_deadline_time=?,
          for_pre_student=?, for_online_exam=?, academic_year=?
         WHERE id=?`,
        [
          name,
          display_name || "",
          order_no || 0,
          result_date || "",
          result_time || "",
          classwise_result ? 1 : 0,
          is_active ? 1 : 0,
          display_year_bs || "",
          display_year_ad || "",
          teacher_deadline_date || "",
          teacher_deadline_time || "",
          admin_deadline_date || "",
          admin_deadline_time || "",
          for_pre_student ? 1 : 0,
          for_online_exam ? 1 : 0,
          academic_year || "",
          id,
        ],
      );

      const [rows] = await pool.query("SELECT * FROM exam_types WHERE id = ?", [
        id,
      ]);
      if (rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: "Exam type not found" });
      }
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/exam-types/:id/publish
 * Publishes marks for this exam type.
 */
router.post(
  "/:id/publish",
  requireRole("admin", "superadmin", "coordinator"),
  validate(idParamSchema, "params"),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const isPublished = req.body?.is_published !== undefined ? (req.body.is_published ? 1 : 0) : 1;
      await pool.query(
        "UPDATE exam_types SET is_marks_published = ? WHERE id = ?",
        [isPublished, id],
      );
      const [rows] = await pool.query("SELECT * FROM exam_types WHERE id = ?", [
        id,
      ]);
      if (rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: "Exam type not found" });
      }
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/exam-types/:id/unpublish
 * Unpublishes marks for this exam type.
 */
router.post(
  "/:id/unpublish",
  requireRole("admin", "superadmin", "coordinator"),
  validate(idParamSchema, "params"),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      await pool.query(
        "UPDATE exam_types SET is_marks_published = 0 WHERE id = ?",
        [id],
      );
      const [rows] = await pool.query("SELECT * FROM exam_types WHERE id = ?", [
        id,
      ]);
      if (rows.length === 0) {
        return res
          .status(404)
          .json({ success: false, error: "Exam type not found" });
      }
      res.json(rows[0]);
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/exam-types/:id
 * Removes an exam type if no operational records depend on it.
 */
router.delete(
  "/:id",
  requireRole("admin", "superadmin"),
  validate(idParamSchema, "params"),
  async (req, res, next) => {
    try {
      const { id } = req.params;

      const dependencies = [
        [
          "Exam Schedules",
          "SELECT COUNT(*) AS cnt FROM exam_schedules WHERE exam_type_id = ?",
        ],
        [
          "Mark Setups",
          "SELECT COUNT(*) AS cnt FROM mark_setup_masters WHERE exam_type_id = ?",
        ],
        [
          "Exam Type Groups",
          "SELECT COUNT(*) AS cnt FROM exam_type_group_items WHERE exam_type_id = ?",
        ],
        [
          "Exam Group Current Exam",
          "SELECT COUNT(*) AS cnt FROM exam_type_groups WHERE current_exam_id = ?",
        ],
        [
          "Exam Attendance",
          "SELECT COUNT(*) AS cnt FROM exam_attendance WHERE exam_id = ?",
        ],
        [
          "Bulk Exam Attendance",
          "SELECT COUNT(*) AS cnt FROM exam_attendance_bulk WHERE exam_id = ?",
        ],
        [
          "Individual Exam Attendance",
          "SELECT COUNT(*) AS cnt FROM exam_attendance_individual WHERE exam_id = ?",
        ],
        [
          "Exam Attendance Summaries",
          "SELECT COUNT(*) AS cnt FROM exam_attendance_summary WHERE exam_id = ?",
        ],
        [
          "Blocked Marksheets",
          "SELECT COUNT(*) AS cnt FROM exam_blocked_marksheets WHERE exam_id = ?",
        ],
        [
          "Exam Period Configuration",
          "SELECT COUNT(*) AS cnt FROM exam_period_config WHERE exam_id = ?",
        ],
        [
          "Exam Room Details",
          "SELECT COUNT(*) AS cnt FROM exam_room_details WHERE exam_id = ?",
        ],
        [
          "Exam Rooms",
          "SELECT COUNT(*) AS cnt FROM exam_rooms WHERE exam_id = ?",
        ],
        [
          "Exam Shift Plans",
          "SELECT COUNT(*) AS cnt FROM exam_shift_plans WHERE exam_id = ?",
        ],
        [
          "Examiner Schedules",
          "SELECT COUNT(*) AS cnt FROM examiner_schedules WHERE exam_id = ?",
        ],
        [
          "Mark Setup Transfers (source)",
          "SELECT COUNT(*) AS cnt FROM mark_setup_transfers WHERE from_exam_id = ?",
        ],
        [
          "Mark Setup Transfers (target)",
          "SELECT COUNT(*) AS cnt FROM mark_setup_transfers WHERE to_exam_id = ?",
        ],
        [
          "Re-Exam Types",
          "SELECT COUNT(*) AS cnt FROM re_exam_types WHERE for_exam_id = ?",
        ],
        [
          "Re-Exam Rooms",
          "SELECT COUNT(*) AS cnt FROM re_exam_rooms WHERE exam_id = ?",
        ],
        [
          "Re-Exam Shift Plans",
          "SELECT COUNT(*) AS cnt FROM re_exam_shift_plans WHERE exam_id = ?",
        ],
        [
          "Published Seat Views",
          "SELECT COUNT(*) AS cnt FROM seat_view_publish WHERE exam_type_id = ?",
        ],
      ];

      const checks = await Promise.all(
        dependencies.map(async ([label, query]) => {
          const [rows] = await pool.query(query, [id]);
          return rows[0]?.cnt > 0 ? label : null;
        }),
      );
      const usedBy = checks.filter(Boolean);

      if (usedBy.length > 0) {
        return res.status(409).json({
          success: false,
          error: `Cannot delete this exam type because it is in use by: ${usedBy.join(", ")}. Deactivate it instead.`,
          code: "FOREIGN_KEY_CONSTRAINT",
        });
      }

      await pool.query("DELETE FROM exam_types WHERE id = ?", [id]);
      res.json({ success: true, message: "Exam type deleted successfully" });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
