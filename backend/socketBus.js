// backend/socketBus.js
//
// Tiny singleton wrapper around the Socket.IO server instance so any route
// or service (panels.js, scheduler.js, mailFetcher.js, ...) can emit
// real-time events without importing index.js and creating a require cycle.
//
// Events emitted:
//   'notification:new' -> a single row from the `notifications` table
//   'mail:new'          -> a single row from the `comm_mailbox` table (inbox)
//
// Rooms: every socket authenticates with the same JWT used for REST calls
// (sent as `auth.token` on connect) and joins exactly one room:
//   - portal users (teacher/coordinator/accountant) -> `teacher:<teacher_id>`
//   - everyone else (Admin)                          -> `admin`
// This keeps real-time delivery in sync with the REST scoping in
// GET /api/panels/notifications — a teacher's socket only ever receives
// events meant for them, not every connected client (previously `io.emit`
// broadcast everything to everyone, which is why one teacher's message
// notification was showing up in every other teacher's bell).

const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is required — refusing to start with an insecure default.");
}
const PORTAL_ROLES = ["teacher", "coordinator", "accountant"];

let io = null;

function roomForToken(token) {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    if (PORTAL_ROLES.includes(decoded.role) && decoded.teacher_id) {
      return `teacher:${decoded.teacher_id}`;
    }
    if (decoded.role === "admin" || decoded.role === "superadmin") {
      return "admin";
    }
    if (decoded.role === "student" && decoded.student_id) {
      return `student:${decoded.student_id}`;
    }
    return null;
  } catch (err) {
    return null; // invalid/expired token — don't put it in any room
  }
}

const ALLOWED_SOCKET_ORIGINS = [
  "https://erp.suhanischool.edu.np",
  "https://test.uttamsah.com.np",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost",
  "https://localhost",
  "capacitor://localhost",
  "ionic://localhost",
];

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_SOCKET_ORIGINS.includes(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?$/.test(origin)) return true;
  if (/^https:\/\/([a-zA-Z0-9-]+\.)*(suhanischool\.edu\.np|uttamsah\.com\.np)$/.test(origin)) return true;
  if (origin.startsWith("capacitor://") || origin.startsWith("ionic://")) return true;
  return false;
}

function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  return cookieHeader.split(";").reduce((acc, pair) => {
    const idx = pair.indexOf("=");
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = decodeURIComponent(pair.slice(idx + 1).trim());
      acc[key] = val;
    }
    return acc;
  }, {});
}

function init(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (isAllowedOrigin(origin)) return callback(null, true);
        return callback(new Error("CORS policy: Not allowed by CORS"), false);
      },
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    let token = socket.handshake.auth?.token;
    if (!token && socket.handshake.headers?.cookie) {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      token = cookies.erp_token || cookies.erp_teacher_token || cookies.studentToken;
    }
    const room = roomForToken(token);
    if (!room) {
      socket.disconnect(true);
      return;
    }
    socket.join(room);

    socket.on("disconnect", () => {});
  });

  console.log("[SocketBus] Socket.IO initialized");
  return io;
}

function getIO() {
  return io;
}

// `notification` is a full row from `notifications`, including the
// `target_teacher_id` column (NULL for admin-only). By default reaches the
// admin room, plus the specific teacher's room when target_teacher_id is
// set. Pass `{ notifyAdmin: false }` for events Admin isn't actually part
// of (e.g. a peer message between two teacher-portal users) — every
// existing caller that doesn't pass opts keeps today's admin-always-notified
// behavior.
function emitNotification(notification, opts = {}) {
  if (!io) return;
  const notifyAdmin = opts.notifyAdmin !== false;
  if (notifyAdmin) io.to("admin").emit("notification:new", notification);
  if (notification && notification.target_teacher_id) {
    io.to(`teacher:${notification.target_teacher_id}`).emit(
      "notification:new",
      notification,
    );
  }
}

// Mail is a single shared Admin-only mailbox — never reaches teacher rooms.
function emitNewMail(mail) {
  if (io) io.to("admin").emit("mail:new", mail);
}

// Real-time internal chat message delivery — scoped to only the participating rooms.
function emitNewMessage(message, { notifyAdmin = false, targetTeacherIds = [] } = {}) {
  if (!io || !message) return;
  if (notifyAdmin) io.to("admin").emit("message:new", message);
  const uniqueIds = new Set(
    (targetTeacherIds || []).map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0)
  );
  for (const tid of uniqueIds) {
    io.to(`teacher:${tid}`).emit("message:new", message);
  }
}

module.exports = { init, getIO, emitNotification, emitNewMail, emitNewMessage };
