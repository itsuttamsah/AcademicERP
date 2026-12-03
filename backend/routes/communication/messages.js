// backend/routes/communication/messages.js
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const db = require("../../mysqlClient");
const { emitNotification, emitNewMessage } = require("../../socketBus");
const { safeAttachmentFilter } = require("../../utils/uploadFilter");

// Verifies a student is in one of the given teacher's actual teaching
// classes (any subject — messaging isn't subject-scoped like Remarks).
async function isTeachersStudent(tid, studentId) {
  const [[row]] = await db.query(
    `
    SELECT 1
    FROM students s
    WHERE s.id = ? AND EXISTS (
      SELECT 1 FROM (
        SELECT cs.class_id, cs.section_id FROM class_schedule_entries cse
          JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cse.teacher_id = ?
        UNION
        SELECT cs.class_id, cs.section_id FROM class_schedule_optionals cso
          JOIN class_schedule_entries cse ON cse.id = cso.entry_id
          JOIN class_schedules cs ON cs.id = cse.schedule_id WHERE cso.teacher_id = ?
      ) AS t
      WHERE t.class_id = s.class_id AND (t.section_id = s.section_id OR (t.section_id IS NULL AND s.section_id IS NULL))
    )
    LIMIT 1
  `,
    [studentId, tid, tid],
  );
  return !!row;
}

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads", "messages");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safe = `msg-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, safe);
  },
});

const upload = multer({
  storage,
  fileFilter: safeAttachmentFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
});

// ── POST /api/messages/upload ────────────────────────────────────────────────
router.post("/upload", upload.single("file"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const fileUrl = `/uploads/messages/${req.file.filename}`;
    res.json({
      url: fileUrl,
      filename: req.file.originalname,
      size: req.file.size,
    });
  } catch (err) {
    console.error("[Messages] POST /upload error:", err);
    res.status(500).json({ error: "File upload failed" });
  }
});

// ── GET /api/messages/conversations ─────────────────────────────────────────
router.get("/conversations", async (req, res) => {
  try {
    const { search, type } = req.query;

    // Build the filtered message set first.  A thread can contain messages
    // with different recipient metadata (for example, teacher -> Admin and
    // Admin -> teacher); grouping by that metadata returned the same
    // conversation_id more than once and caused duplicate React keys.
    let whereClause = "WHERE 1=1";
    const params = [];

    // Teacher role only sees: the shared conversation with Admin (stored as
    // recipient_type='Individual Teacher', recipient_id=own id) and any
    // conversations they personally started. Coordinator/Accountant see all
    // conversations they sent or received.
    if (req.user?.role === "teacher") {
      const tid = req.user.teacher_id;
      whereClause += ` AND ((recipient_type = 'Individual Teacher' AND recipient_id = ?) OR sender_id = ?)`;
      params.push(tid, tid);
    } else if (
      req.user?.role === "coordinator" ||
      req.user?.role === "accountant"
    ) {
      const tid = req.user.teacher_id;
      if (tid) {
        whereClause += ` AND (sender_id = ? OR (recipient_type = 'Individual Teacher' AND recipient_id = ?))`;
        params.push(tid, tid);
      }
    } else {
      // Admin (or any non-portal viewer): only the canonical Admin <-> one
      // teacher-portal-user threads belong here. Peer threads between two
      // teacher-portal users (e.g. a teacher messaging their coordinator)
      // are none of Admin's business and must never surface in Admin's
      // inbox — see the 'conv_peer_teacher_' id scheme in POST / below.
      whereClause += ` AND conversation_id NOT LIKE 'conv_peer_teacher_%'`;
    }

    if (search) {
      whereClause += ` AND (recipient_name LIKE ? OR message_text LIKE ? OR conversation_id LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const query = `
      SELECT
        latest.conversation_id,
        latest.recipient_type,
        latest.recipient_id,
        latest.recipient_name,
        latest.sender_id AS last_sender_id,
        summary.last_activity,
        summary.unread_count,
        latest.message_text AS last_message,
        latest.sender_name AS last_sender,
        latest.created_at AS last_time
      FROM (
        SELECT
          conversation_id,
          MAX(id) AS latest_message_id,
          MAX(created_at) AS last_activity,
          SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread_count
        FROM comm_messages
        ${whereClause}
        GROUP BY conversation_id
      ) AS summary
      JOIN comm_messages AS latest ON latest.id = summary.latest_message_id
      ORDER BY summary.last_activity DESC, latest.id DESC
    `;

    const [convs] = await db.query(query, params);

    // 'Individual Teacher' rows store a single recipient_name — "who the
    // sender of THAT message addressed it to". That's correct for whichever
    // side sent it, but the exact same row is shown to BOTH participants
    // (Admin's inbox reuses it as-is, and the teacher/coordinator/accountant
    // portal did too) — so whenever the portal viewer happens to be the one
    // who sent the latest message, they were seeing their own addressee's
    // name reused verbatim, and whenever they *received* it, they were
    // seeing (via the special "message Admin" self-referencing thread, or
    // any teacher<->coordinator/accountant thread) whatever name got stored
    // for the other direction — in both cases, not necessarily "the other
    // person in this conversation, from my point of view". Recompute that
    // here, per viewer: if I sent the latest message, the other party is
    // whoever I addressed it to (Admin, for the self-referencing thread —
    // recipient_id equal to my own id — since that thread has no separate
    // stored name for "Admin"; otherwise recipient_name as stored is already
    // correct). If they sent it, the other party is simply the sender.
    const portalRoles = ["teacher", "coordinator", "accountant"];
    if (portalRoles.includes(req.user?.role) && req.user?.teacher_id) {
      const myTid = String(req.user.teacher_id);
      for (const c of convs) {
        if (c.recipient_type === "Individual Teacher") {
          const iSentLatest =
            c.last_sender_id != null && String(c.last_sender_id) === myTid;
          if (iSentLatest) {
            if (String(c.recipient_id) === myTid) c.recipient_name = "Admin";
          } else {
            c.recipient_name = c.last_sender;
          }
        }
        delete c.last_sender_id;
      }
    } else {
      for (const c of convs) delete c.last_sender_id;
    }

    res.json(convs);
  } catch (err) {
    console.error("[Messages] GET /conversations error:", err.message);
    res.status(500).json({ error: "Failed to fetch conversations" });
  }
});

// ── GET /api/messages/history ────────────────────────────────────────────────
router.get("/history", async (req, res) => {
  try {
    const { conversation_id } = req.query;
    if (!conversation_id)
      return res.status(400).json({ error: "conversation_id is required" });

    // Defense in depth: portal users can't fetch a conversation_id they don't
    // participate in just by guessing/constructing the string.
    const portalRoles = ["teacher", "coordinator", "accountant"];
    if (portalRoles.includes(req.user?.role)) {
      const tid = req.user.teacher_id;
      const [[owns]] = await db.query(
        `SELECT 1 FROM comm_messages WHERE conversation_id = ?
           AND ((recipient_type = 'Individual Teacher' AND recipient_id = ?) OR sender_id = ?) LIMIT 1`,
        [conversation_id, tid, tid],
      );
      if (!owns)
        return res.status(403).json({ error: "Not your conversation" });
    }

    const [rows] = await db.query(
      `SELECT * FROM comm_messages WHERE conversation_id = ? ORDER BY id ASC`,
      [conversation_id],
    );

    // Auto mark as read
    db.query(`UPDATE comm_messages SET is_read = 1 WHERE conversation_id = ?`, [
      conversation_id,
    ]);

    res.json(rows);
  } catch (err) {
    console.error("[Messages] GET /history error:", err.message);
    res.status(500).json({ error: "Failed to fetch message history" });
  }
});

// ── POST /api/messages ───────────────────────────────────────────────────────
router.post("/", async (req, res) => {
  try {
    let {
      conversation_id,
      sender_id,
      sender_name,
      sender_role,
      recipient_type,
      recipient_id,
      recipient_name,
      subject,
      message_text,
      attachment_url,
    } = req.body;

    if (!message_text || !message_text.trim()) {
      return res.status(400).json({ error: "Message text is required" });
    }

    // Frontend recipient-picker lists use type-prefixed ids ("tch_5",
    // "std_23") purely to disambiguate entries within one dropdown. Every
    // server-side ownership/thread-matching check below (and in
    // GET /conversations, GET /history, isTeachersStudent) compares against
    // the raw numeric id, so strip the prefix here before it's used or
    // stored anywhere — for every sender (Admin, Teacher, Coordinator,
    // Accountant), including the Admin/Coordinator -> 'Individual Teacher'
    // rewrites below, which reuse this same id. Without this, e.g. Admin's
    // message to a specific teacher was stored with recipient_id "tch_5"
    // while the teacher's own conversation query compares against the raw
    // numeric id — so the thread silently never appeared on the teacher's
    // side at all.
    if (typeof recipient_id === "string") {
      if (
        (recipient_type === "Individual Teacher" ||
          recipient_type === "Coordinator") &&
        recipient_id.startsWith("tch_")
      ) {
        recipient_id = recipient_id.slice(4);
      } else if (
        recipient_type === "Individual Student" &&
        recipient_id.startsWith("std_")
      ) {
        recipient_id = recipient_id.slice(4);
      }
    }

    // Teacher/Coordinator/Accountant: server-side identity, never trust the
    // client's sender_* fields (previously anyone could claim to be anyone).
    // Also enforce "Message: admin and own class-section students only".
    // true only for the canonical Admin <-> one-teacher-portal-user thread —
    // NOT for a peer thread between two teacher-portal users. Used below to
    // pick the right conversation_id scheme and to decide who gets notified.
    let isAdminThread = false;
    if (
      req.user?.role === "teacher" ||
      req.user?.role === "coordinator" ||
      req.user?.role === "accountant"
    ) {
      const tid = req.user.teacher_id;
      if (!tid)
        return res.status(403).json({ error: "Not a teacher-portal account" });

      const [[teacher]] = await db.query(
        "SELECT first_name, last_name FROM teachers WHERE id = ?",
        [tid],
      );
      if (!teacher)
        return res.status(404).json({ error: "Teacher record not found" });

      sender_id = tid;
      sender_name =
        `${teacher.first_name || ""} ${teacher.last_name || ""}`.trim() ||
        "Teacher";
      sender_role =
        req.user.role === "coordinator"
          ? "Coordinator"
          : req.user.role === "accountant"
            ? "Accountant"
            : "Teacher";

      // Replying inside an existing thread: the client's recipient_* fields
      // are only a per-viewer DISPLAY guess rebuilt from a shared summary
      // row (see the recompute in GET /conversations) — for a peer
      // (non-Admin) thread that guess can point the reply the wrong way
      // (e.g. a coordinator's reply re-addressing itself back to Admin
      // instead of whoever actually just messaged them). The database
      // already knows who the other participant is: whoever sent, or was
      // addressed in, the most recent message in this exact thread — so
      // derive it from there and skip the type validation below entirely,
      // since it was already enforced when this thread was first created.
      let derivedFromThread = false;
      if (
        conversation_id &&
        (conversation_id.startsWith("conv_individual_teacher_") ||
          conversation_id.startsWith("conv_peer_teacher_"))
      ) {
        // Scoped to teacher-portal-to-teacher-portal threads only — student
        // and class/department conversations keep going through the
        // type-specific validation (e.g. isTeachersStudent) on every send,
        // exactly as before, since that check can legitimately change
        // between messages (e.g. a class reassignment) and shouldn't be
        // skipped just because a prior message existed.
        const [[lastRow]] = await db.query(
          `SELECT sender_id, sender_name, recipient_type, recipient_id, recipient_name
             FROM comm_messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 1`,
          [conversation_id],
        );
        if (
          lastRow &&
          lastRow.recipient_type === "Individual Teacher" &&
          (String(lastRow.sender_id) === String(tid) ||
            String(lastRow.recipient_id) === String(tid))
        ) {
          const theyAreLastSender =
            lastRow.sender_id != null &&
            String(lastRow.sender_id) !== String(tid);
          if (theyAreLastSender) {
            recipient_type = "Individual Teacher";
            recipient_id = lastRow.sender_id;
            recipient_name = lastRow.sender_name;
          } else {
            recipient_type = lastRow.recipient_type;
            recipient_id = lastRow.recipient_id;
            recipient_name = lastRow.recipient_name;
          }
          derivedFromThread = true;
        }
      }

      if (derivedFromThread) {
        isAdminThread = String(recipient_id) === String(tid);
      } else if (recipient_type === "Admin") {
        // "Message Admin" is stored as a conversation targeting the
        // sender's own identity (recipient_type: 'Individual Teacher',
        // recipient_id: their own id) — the SAME shape Admin's own
        // MessagePage already understands and lists ("conversation with
        // Teacher X"), so both sides land in one shared thread without a
        // separate "Admin" recipient concept needing to exist in storage.
        recipient_type = "Individual Teacher";
        recipient_id = tid;
        recipient_name = sender_name;
        isAdminThread = true;
      } else if (req.user.role === "teacher") {
        // Plain Teacher is restricted to Admin, Coordinator, Class/Section, + their own students.
        if (
          !["Individual Student", "Class / Section", "Coordinator"].includes(
            recipient_type,
          )
        ) {
          return res.status(403).json({
            error:
              "Teacher Portal can only message Admin, Coordinator, Class, or your own students",
          });
        }
        if (recipient_type === "Individual Student") {
          const allowed = await isTeachersStudent(tid, recipient_id);
          if (!allowed)
            return res.status(403).json({
              error: "You can only message students in your own classes",
            });
        }
        if (recipient_type === "Coordinator") {
          recipient_type = "Individual Teacher";
        }
      } else if (req.user.role === "accountant") {
        if (!["Individual Teacher", "Admin"].includes(recipient_type)) {
          return res
            .status(403)
            .json({ error: "Accountant can only message Admin or Teachers" });
        }
      }
    }

    // 'Individual Teacher' rows come in two kinds that must never collide on
    // the same conversation_id: the ONE canonical shared thread between
    // Admin and a specific teacher-portal user (isAdminThread), and a direct
    // PEER thread between two teacher-portal users (e.g. a teacher and their
    // coordinator) that Admin isn't part of at all. Keying both purely off
    // "the target's id" — as every 'Individual Teacher' row necessarily
    // being an Admin conversation — made a coordinator's own Admin-thread
    // and everyone else's messages *to* that same coordinator land in one
    // merged conversation_id: names bled between unrelated relationships,
    // Admin got copied into (and notified about) conversations it had
    // nothing to do with, and a reply often re-addressed itself to the
    // wrong party. Peer threads get their own id keyed on BOTH participants
    // (sorted, so either side sending computes the same id).
    let convId;
    if (recipient_type === "Individual Teacher" && recipient_id) {
      if (
        isAdminThread ||
        !["teacher", "coordinator", "accountant"].includes(req.user?.role)
      ) {
        convId = `conv_individual_teacher_${recipient_id}`;
      } else {
        const [lo, hi] = [
          String(req.user.teacher_id),
          String(recipient_id),
        ].sort((x, y) => Number(x) - Number(y));
        convId = `conv_peer_teacher_${lo}_${hi}`;
      }
    } else {
      convId =
        conversation_id ||
        `conv_${(recipient_type || "group").toLowerCase().replace(/[^a-z0-9]/g, "_")}_${recipient_id || Date.now()}`;
    }

    const [result] = await db.query(
      `INSERT INTO comm_messages
         (conversation_id, sender_id, sender_name, sender_role, recipient_type, recipient_id, recipient_name, subject, message_text, attachment_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        convId,
        sender_id || null,
        sender_name || "Admin",
        sender_role || "Admin",
        recipient_type || "Individual Student",
        recipient_id || "all",
        recipient_name || "Recipient",
        subject || null,
        message_text.trim(),
        attachment_url || null,
      ],
    );

    const [created] = await db.query(
      `SELECT * FROM comm_messages WHERE id = ?`,
      [result.insertId],
    );

    // Real-time chat push to participating rooms (scoped like GET /conversations)
    const recipientTeacherIdForSocket =
      recipient_type === "Individual Teacher" && recipient_id
        ? parseInt(recipient_id, 10)
        : null;
    emitNewMessage(created[0], {
      notifyAdmin: isAdminThread,
      targetTeacherIds: [sender_id, recipientTeacherIdForSocket].filter(Boolean),
    });

    // Same pattern as inbound mail in mailFetcher.js: every new message also
    // drops a row in `notifications` and pushes it over the socket, so the
    // navbar bell updates immediately without a page refresh. Scoped with
    // target_teacher_id so ONLY Admin and (when relevant) the one specific
    // teacher-portal user this message concerns ever sees it — not every
    // connected teacher (see GET /api/panels/notifications and socketBus.js).
    try {
      const recipientTeacherId =
        recipient_type === "Individual Teacher" && recipient_id
          ? parseInt(recipient_id, 10)
          : null;
      // Don't self-notify the sender when they're the same teacher-portal
      // user this thread is with (e.g. a teacher messaging Admin) — the
      // other side (Admin, or the peer participant) still gets it below.
      const targetTeacherId =
        recipientTeacherId && String(sender_id) !== String(recipientTeacherId)
          ? recipientTeacherId
          : null;

      // Admin only belongs in this notification when the thread genuinely
      // IS an Admin conversation, and never when Admin is the one who just
      // sent it. A peer thread between two teacher-portal users
      // (isAdminThread === false) is none of Admin's business, and an
      // Admin-sent message shouldn't ping Admin's own bell.
      const senderIsAdmin = !sender_id;
      const notifyAdmin = isAdminThread && !senderIsAdmin;

      const notifMessage = `New message from ${sender_name || "Admin"}${subject ? `: ${subject}` : ""}`;
      const [notifResult] = await db.query(
        "INSERT INTO notifications (message, type, created_by, link, target_teacher_id) VALUES (?, ?, ?, ?, ?)",
        [
          notifMessage,
          "message",
          sender_name || "admin",
          "/communication/messages",
          targetTeacherId,
        ],
      );
      const [notifRows] = await db.query(
        "SELECT * FROM notifications WHERE id = ?",
        [notifResult.insertId],
      );
      emitNotification(notifRows[0], { notifyAdmin });
    } catch (notifErr) {
      console.error(
        "[Messages] Failed to create notification for new message:",
        notifErr.message,
      );
    }

    res.status(201).json(created[0]);
  } catch (err) {
    console.error("[Messages] POST / error:", err.message);
    res.status(500).json({ error: "Failed to send message" });
  }
});

// ── PUT /api/messages/read ────────────────────────────────────────────────────
router.put("/read", async (req, res) => {
  try {
    const { conversation_id } = req.body;
    if (!conversation_id)
      return res.status(400).json({ error: "conversation_id is required" });

    await db.query(
      `UPDATE comm_messages SET is_read = 1 WHERE conversation_id = ?`,
      [conversation_id],
    );
    res.json({ success: true });
  } catch (err) {
    console.error("[Messages] PUT /read error:", err.message);
    res.status(500).json({ error: "Failed to mark as read" });
  }
});

// ── GET /api/messages/recipients ─────────────────────────────────────────────
router.get("/recipients", async (req, res) => {
  try {
    // Students — status can be 'active', 'passout', etc. Show non-passout
    const [students] = await db.query(`
      SELECT s.id,
             CONCAT(s.first_name,
                    IF(s.middle_name IS NOT NULL AND s.middle_name != '', CONCAT(' ', s.middle_name), ''),
                    ' ', s.last_name) AS full_name,
             s.registration_no,
             s.photo,
             c.name AS class_name,
             sec.name AS section_name
      FROM students s
      LEFT JOIN classes c   ON c.id = s.class_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.status != 'passout'
      LIMIT 200
    `);

    // Teachers — all active staff
    const [teachers] = await db.query(`
      SELECT id,
             CONCAT(first_name, IF(middle_name IS NOT NULL AND middle_name != '', CONCAT(' ', middle_name), ''), ' ', last_name) AS full_name,
             employee_code,
             department,
             photo
      FROM teachers
      WHERE (status IS NULL OR LOWER(status) NOT IN ('left', 'inactive'))
      LIMIT 200
    `);

    // Classes
    const [classes] = await db.query(
      `SELECT id, name FROM classes ORDER BY order_no ASC`,
    );

    res.json({
      students: students.map((s) => {
        const parts = [
          s.full_name,
          s.registration_no,
          s.class_name,
          s.section_name,
        ].filter(Boolean);
        return {
          id: `std_${s.id}`,
          name: parts.join(" – "),
          photo: s.photo ? `/uploads/students/${s.photo}` : null,
          type: "Individual Student",
        };
      }),
      teachers: teachers.map((t) => ({
        id: `tch_${t.id}`,
        name: `${t.full_name} (${t.department || t.employee_code || "Teacher"})`,
        photo: t.photo ? `/uploads/teachers/${t.photo}` : null,
        type: "Individual Teacher",
      })),
      classes: classes.map((c) => ({
        id: `cls_${c.id}`,
        name: `Class: ${c.name}`,
        type: "Class / Section",
      })),
      departments: [
        {
          id: "dept_admin",
          name: "Department: Administration",
          type: "Department",
        },
        {
          id: "dept_academic",
          name: "Department: Academic Affairs",
          type: "Department",
        },
        {
          id: "dept_exam",
          name: "Department: Examination Cell",
          type: "Department",
        },
        {
          id: "dept_accounts",
          name: "Department: Accounts & Fees",
          type: "Department",
        },
      ],
    });
  } catch (err) {
    console.error("[Messages] GET /recipients error:", err.message);
    res.status(500).json({ error: "Failed to load recipients" });
  }
});

module.exports = router;
