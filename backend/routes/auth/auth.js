const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const db = require('../../mysqlClient');
const authMiddleware = require('../../utils/authMiddleware');

// ── UA Parsing helpers ──────────────────────────────────────────────────────
function parseUserAgent(ua = '') {
  const uaLower = ua.toLowerCase();

  // Device type
  let device_type = 'desktop';
  if (/mobile|android.*mobile|iphone|ipod|blackberry|bb|playbook|windows phone/i.test(ua)) {
    device_type = 'mobile';
  } else if (/tablet|ipad|android(?!.*mobile)/i.test(ua)) {
    device_type = 'tablet';
  }

  // Browser
  let browser = 'Unknown';
  if (/edg\/([\d.]+)/i.test(ua))          browser = 'Edge '        + ua.match(/edg\/([\d.]+)/i)[1].split('.')[0];
  else if (/opr\/([\d.]+)/i.test(ua))     browser = 'Opera '       + ua.match(/opr\/([\d.]+)/i)[1].split('.')[0];
  else if (/firefox\/([\d.]+)/i.test(ua)) browser = 'Firefox '     + ua.match(/firefox\/([\d.]+)/i)[1].split('.')[0];
  else if (/chrome\/([\d.]+)/i.test(ua))  browser = 'Chrome '      + ua.match(/chrome\/([\d.]+)/i)[1].split('.')[0];
  else if (/safari\/([\d.]+)/i.test(ua) && /version\/([\d.]+)/i.test(ua))
    browser = 'Safari ' + ua.match(/version\/([\d.]+)/i)[1].split('.')[0];
  else if (/msie ([\d.]+)/i.test(ua) || /trident/i.test(ua)) browser = 'IE';
  else if (/okhttp/i.test(ua))            browser = 'Android App';
  else if (/dart/i.test(ua))              browser = 'Flutter App';

  // OS
  let os = 'Unknown';
  if (/windows nt 10/i.test(ua))      os = 'Windows 10/11';
  else if (/windows nt 6\.3/i.test(ua)) os = 'Windows 8.1';
  else if (/windows nt 6\.1/i.test(ua)) os = 'Windows 7';
  else if (/windows/i.test(ua))        os = 'Windows';
  else if (/android ([\d.]+)/i.test(ua)) os = 'Android ' + ua.match(/android ([\d.]+)/i)[1].split('.')[0];
  else if (/iphone os ([\d_]+)/i.test(ua)) os = 'iOS ' + ua.match(/iphone os ([\d_]+)/i)[1].replace(/_/g,'.');
  else if (/ipad.*os ([\d_]+)/i.test(ua))  os = 'iPadOS ' + ua.match(/ipad.*os ([\d_]+)/i)[1].replace(/_/g,'.');
  else if (/mac os x ([\d_.]+)/i.test(ua)) os = 'macOS ' + ua.match(/mac os x ([\d_.]+)/i)[1].replace(/_/g,'.');
  else if (/linux/i.test(ua))           os = 'Linux';

  return { device_type, browser, os };
}

// ── Account lockout helpers ──────────────────────────────────────────────────
const MAX_FAILED_ATTEMPTS = 10;
const LOCKOUT_MINUTES     = 30;

async function isLockedOut(username) {
  try {
    const [[row]] = await db.query(
      'SELECT locked_until FROM login_lockouts WHERE username = ? AND locked_until > NOW()',
      [username]
    );
    return row ? row.locked_until : null;
  } catch { return null; }
}

async function recordFailedAttempt(username) {
  try {
    await db.query(
      `INSERT INTO login_lockouts (username, failed_count, locked_until)
         VALUES (?, 1, DATE_ADD(NOW(), INTERVAL 1 MINUTE))
       ON DUPLICATE KEY UPDATE
         failed_count = failed_count + 1,
         locked_until = IF(failed_count + 1 >= ?, DATE_ADD(NOW(), INTERVAL ? MINUTE), locked_until)`,
      [username, MAX_FAILED_ATTEMPTS, LOCKOUT_MINUTES]
    );
  } catch { /* non-fatal */ }
}

async function clearLockout(username) {
  try {
    await db.query('DELETE FROM login_lockouts WHERE username = ?', [username]);
  } catch { /* non-fatal */ }
}

function generateSessionId() {
  return crypto.randomBytes(32).toString('hex');
}

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required — refusing to start with an insecure default.');
}

// Rate limiter: Protects against brute-force attacks while accommodating shared school Wi-Fi
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many failed login attempts from this network. Please try again after 15 minutes.' }
});

// 1. POST /api/auth/login
router.post('/login', loginLimiter, async (req, res) => {
  const { username, password } = req.body;
  const ipAddress = req.ip || req.connection.remoteAddress || 'Unknown';
  const userAgent = req.headers['user-agent'] || 'Unknown';
  const { device_type, browser, os } = parseUserAgent(userAgent);

  // Helper to log history with enhanced fields
  const logActivity = async (status, user = username, failure_reason = null, session_id = null) => {
    try {
      await db.query(
        `INSERT INTO login_history
           (username, ip_address, user_agent, device_type, browser, os, status, failure_reason, session_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [user || 'unknown', ipAddress, userAgent, device_type, browser, os, status, failure_reason, session_id]
      );
    } catch (e) {
      console.warn('Could not log login history', e);
    }
  };

  if (!username || !password) {
    await logActivity('Failed', username, 'Missing credentials');
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    // Account lockout check
    const lockedUntil = await isLockedOut(username);
    if (lockedUntil) {
      const remainingMs = new Date(lockedUntil) - new Date();
      const remainingMin = Math.ceil(remainingMs / 60000);
      return res.status(423).json({
        error: `Account temporarily locked due to too many failed attempts. Try again in ${remainingMin} minute(s).`,
        locked: true,
        locked_until: lockedUntil
      });
    }

    const [rows] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    if (rows.length === 0) {
      await recordFailedAttempt(username);
      await logActivity('Failed', username, 'User not found');
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const user = rows[0];

    // Check if account is active (teacher/coordinator accounts can be deactivated)
    if (user.is_active === 0) {
      await logActivity('Failed', username, 'Account deactivated');
      return res.status(403).json({ error: 'Your account has been deactivated. Contact the administrator.' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      await recordFailedAttempt(username);
      await logActivity('Failed', username, 'Wrong password');
      // Check if now locked
      const nowLocked = await isLockedOut(username);
      if (nowLocked) {
        return res.status(423).json({
          error: `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
          locked: true
        });
      }
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    // If teacher/coordinator — fetch their real name from teachers table
    let displayName = user.username;
    let teacherId = user.teacher_id || null;
    let photo = null;
    let gender = null;

    if (user.teacher_id) {
      const [[teacher]] = await db.query(
        `SELECT CONCAT(COALESCE(first_name,''), ' ', COALESCE(last_name,'')) AS full_name, designation, photo, gender, status
         FROM teachers WHERE id = ?`,
        [user.teacher_id]
      );
      if (teacher && ['left', 'inactive'].includes(String(teacher.status || '').toLowerCase())) {
        await logActivity('Blocked (Left)');
        return res.status(403).json({ error: 'This employee account is inactive (marked as left). Please contact the administrator.' });
      }
      if (teacher) {
        displayName = teacher.full_name.trim();
        photo = teacher.photo ? `/uploads/teachers/${teacher.photo}` : null;
        gender = teacher.gender;
      }

      // Dynamically check coordinator assignment (role updates without re-login)
      const [[coord]] = await db.query(
        'SELECT id FROM assign_coordinators WHERE teacher_id = ?', [user.teacher_id]
      );
      // Update role in DB if it changed
      let currentRole = 'teacher';
      if (coord) {
        currentRole = 'coordinator';
      } else if (teacher && (teacher.designation || '').toLowerCase().trim() === 'accountant') {
        currentRole = 'accountant';
      }

      if (user.role !== currentRole && user.role !== 'admin') {
        await db.query('UPDATE users SET role = ? WHERE id = ?', [currentRole, user.id]);
        user.role = currentRole;
      }
    }

    // Generate a unique session ID for this login
    const sessionId = generateSessionId();

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, displayName, teacher_id: teacherId, sid: sessionId },
      JWT_SECRET,
      { expiresIn: '30d' }
    );

    const tokenExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    // record last_login timestamp for this user
    try {
      await db.query('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);
      // refresh user object last_login value
      const [[fresh]] = await db.query('SELECT last_login FROM users WHERE id = ?', [user.id]);
      if (fresh && fresh.last_login) user.last_login = fresh.last_login;
    } catch (e) {
      console.warn('Could not update last_login for user', user.id, e);
    }

    // Clear lockout on successful login
    await clearLockout(username);

    // Log successful login with session ID
    await logActivity('Success', user.username, null, sessionId);

    // Register active session
    try {
      await db.query(
        `INSERT INTO active_sessions
           (session_id, username, user_id, ip_address, user_agent, device_type, browser, os, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [sessionId, user.username, user.id, ipAddress, userAgent, device_type, browser, os, tokenExpiresAt]
      );
    } catch (e) {
      console.warn('Could not register active session', e);
    }

    // For teacher/coordinator/accountant — fetch their allowed features from app_config
    let features = null;
    if (user.role === 'teacher' || user.role === 'coordinator' || user.role === 'accountant') {
      try {
        const [configRows] = await db.query(
          'SELECT feature_key, is_enabled, web_enabled, mobile_enabled FROM app_config WHERE role = ?', [user.role]
        );
        features = {};
        const mobileFeatures = {};
        configRows.forEach(r => {
          features[r.feature_key] = r.web_enabled === undefined ? r.is_enabled === 1 : r.web_enabled === 1;
          mobileFeatures[r.feature_key] = r.mobile_enabled === undefined ? r.is_enabled === 1 : r.mobile_enabled === 1;
        });
        user.mobile_features = mobileFeatures;
      } catch (e) {
        // app_config table may not exist yet — use defaults
        features = null;
      }
    }

    const isProduction = process.env.NODE_ENV === 'production';
    const cookieOptions = {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      path: '/'
    };

    // Set role-scoped HttpOnly cookies so Teacher/Student tabs never overwrite Admin's erp_token
    if (user.role === 'teacher' || user.role === 'coordinator' || user.role === 'accountant') {
      res.cookie('erp_teacher_token', token, cookieOptions);
    } else if (user.role === 'student') {
      res.cookie('studentToken', token, cookieOptions);
    } else {
      res.cookie('erp_token', token, cookieOptions);
    }

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        last_login: user.last_login || null,
        displayName,
        teacher_id: teacherId,
        photo,
        gender,
        features
        ,mobile_features: user.mobile_features || null
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    await logActivity('Failed');
    res.status(500).json({ error: 'Server error during login' });
  }
});

// 2. POST /api/auth/register (Admin only)
router.post('/register', authMiddleware, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only administrators can register new users' });
  }

  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password are required' });

  try {
    const [existing] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existing.length > 0) return res.status(400).json({ error: 'Username is already taken' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    await db.query('INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
      [username, hashedPassword, role || 'admin']);

    res.status(201).json({ success: true, message: 'User registered successfully' });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Server error during registration' });
  }
});

// 3. GET /api/auth/me
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT u.id, u.username, u.role, u.teacher_id, u.created_at, u.last_login,
        CONCAT(COALESCE(t.first_name,''), ' ', COALESCE(t.last_name,'')) AS displayName
       FROM users u
       LEFT JOIN teachers t ON t.id = u.teacher_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(rows[0]);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Server error fetching user profile' });
  }
});

// 4. POST /api/auth/change-password
router.post('/change-password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required' });
  }

  try {
    const [rows] = await db.query('SELECT * FROM users WHERE id = ?', [req.user.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'User not found' });

    const user = rows[0];
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(400).json({ error: 'Incorrect current password' });

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    // Remove plain_password usage
    await db.query(
      'UPDATE users SET password = ? WHERE id = ?',
      [hashedPassword, req.user.id]
    );

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Server error changing password' });
  }
});

// 5. POST /api/auth/logout
router.post('/logout', (req, res) => {
  const isProduction = process.env.NODE_ENV === 'production';
  const clearOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/'
  };
  const portal = req.body?.portal || req.query?.portal;
  if (portal === 'teacher') {
    res.clearCookie('erp_teacher_token', clearOptions);
  } else if (portal === 'student') {
    res.clearCookie('studentToken', clearOptions);
  } else if (portal === 'admin') {
    res.clearCookie('erp_token', clearOptions);
  } else {
    res.clearCookie('erp_token', clearOptions);
    res.clearCookie('erp_teacher_token', clearOptions);
    res.clearCookie('studentToken', clearOptions);
  }
  res.json({ success: true, message: 'Logged out successfully' });
});

module.exports = router;
