const jwt = require("jsonwebtoken");
const db = require("../mysqlClient");

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is required — refusing to start with an insecure default.");
}

module.exports = async (req, res, next) => {
  const fullPath = req.baseUrl + req.path;

  if (fullPath === "/api/auth/login" || fullPath === "/api/auth/logout") {
    return next();
  }

  if (fullPath.startsWith("/api/") === false) {
    return next();
  }

  if (req.method === "OPTIONS") {
    return next();
  }

  let token = null;

  // 1. Prefer explicit Authorization: Bearer <token> header when present so
  // multi-tab portals (Admin + Teacher/Student) never hijack each other's session.
  const authHeader = req.headers["authorization"];
  if (authHeader && typeof authHeader === "string") {
    const parts = authHeader.split(" ");
    if (parts.length === 2 && parts[0] === "Bearer" && parts[1]) {
      token = parts[1];
    }
  }

  // 2. Fallback to HttpOnly cookies (web browsers without explicit Bearer header)
  if (!token && req.cookies) {
    token = req.cookies.erp_token || req.cookies.erp_teacher_token || req.cookies.studentToken;
  }

  if (!token) {
    return res.status(401).json({ error: "Access denied. No token provided." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;

    // Token invalidation check: Verify user is still active in database
    if (decoded.id) {
      try {
        const [rows] = await db.query(
          "SELECT id, role, is_active FROM users WHERE id = ?",
          [decoded.id]
        );
        if (rows.length === 0 || rows[0].is_active === 0) {
          return res.status(401).json({ error: "Session invalidated or account deactivated." });
        }
        // Ensure real-time role accuracy
        if (rows[0].role) {
          req.user.role = rows[0].role;
        }
        // Populate feature flags for requireFeature() middleware.
        // Skip for admin/superadmin — they bypass feature checks entirely.
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin') {
          try {
            const [featureRows] = await db.query(
              "SELECT feature_key, is_enabled FROM user_app_config WHERE user_id = ?",
              [decoded.id]
            );
            const features = {};
            featureRows.forEach(r => { features[r.feature_key] = r.is_enabled === 1; });
            req.user.features = features;
          } catch (_) {
            req.user.features = {};
          }
        }
      } catch (dbErr) {
        console.error("Auth verification DB check error:", dbErr);
        return res.status(503).json({ error: "Authentication service temporarily unavailable." });
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
};
