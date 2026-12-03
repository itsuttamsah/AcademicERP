const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');
const authMiddleware = require('../../utils/authMiddleware');

// All routes require authentication
router.use(authMiddleware);

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/login-activity
// Returns: current/last login + full paginated history + security stats
// ─────────────────────────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
  const username = req.user.username;
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(50, parseInt(req.query.limit) || 20);
  const status = req.query.status || 'all';   // 'all' | 'Success' | 'Failed'
  const offset = (page - 1) * limit;

  try {
    // 1. Current + last success
    const [successRows] = await db.query(
      `SELECT id, ip_address, user_agent, device_type, browser, os, timestamp, session_id
       FROM login_history
       WHERE username = ? AND status = 'Success'
       ORDER BY timestamp DESC LIMIT 2`,
      [username]
    );

    const current = successRows[0] || null;
    const last    = successRows[1] || null;

    // 2. Full paginated history
    const statusFilter = status !== 'all' ? `AND status = ?` : '';
    const params = status !== 'all'
      ? [username, status, limit, offset]
      : [username, limit, offset];

    const [historyRows] = await db.query(
      `SELECT id, ip_address, user_agent, device_type, browser, os,
              status, failure_reason, timestamp, session_id
       FROM login_history
       WHERE username = ? ${statusFilter}
       ORDER BY timestamp DESC
       LIMIT ? OFFSET ?`,
      params
    );

    const countParams = status !== 'all' ? [username, status] : [username];
    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM login_history WHERE username = ? ${statusFilter}`,
      countParams
    );

    // 3. Security stats (last 30 days)
    const [[stats]] = await db.query(
      `SELECT
         COUNT(*) AS total_logins,
         SUM(status = 'Success') AS success_count,
         SUM(status = 'Failed')  AS failed_count,
         COUNT(DISTINCT ip_address) AS unique_ips,
         COUNT(DISTINCT device_type) AS unique_devices
       FROM login_history
       WHERE username = ? AND timestamp >= NOW() - INTERVAL 30 DAY`,
      [username]
    );

    // 4. Distinct IPs seen in last 90 days
    const [knownIPs] = await db.query(
      `SELECT DISTINCT ip_address FROM login_history
       WHERE username = ? AND status = 'Success'
         AND timestamp >= NOW() - INTERVAL 90 DAY
       ORDER BY ip_address`,
      [username]
    );
    const knownIPSet = new Set(knownIPs.map(r => r.ip_address));

    // 5. Suspicious alerts — failed attempts in last 24h (>= 3)
    const [[failedRecent]] = await db.query(
      `SELECT COUNT(*) AS cnt FROM login_history
       WHERE username = ? AND status = 'Failed'
         AND timestamp >= NOW() - INTERVAL 24 HOUR`,
      [username]
    );

    // 6. New IP alert for current login
    const newIpAlert = current && !knownIPSet.has(current.ip_address)
      ? { type: 'new_ip', ip: current.ip_address, time: current.timestamp }
      : null;

    const alerts = [];
    if (newIpAlert) alerts.push(newIpAlert);
    if (failedRecent.cnt >= 3) {
      alerts.push({ type: 'failed_attempts', count: failedRecent.cnt, period: '24h' });
    }

    // 7. Active sessions (not revoked, not expired)
    const [sessions] = await db.query(
      `SELECT id, session_id, ip_address, device_type, browser, os, created_at, expires_at
       FROM active_sessions
       WHERE username = ? AND is_revoked = 0
         AND (expires_at IS NULL OR expires_at > NOW())
       ORDER BY created_at DESC`,
      [username]
    ).catch(() => [[]]);  // graceful if table doesn't exist yet

    res.json({
      current,
      last,
      history: historyRows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      stats: {
        total_logins:   stats.total_logins   || 0,
        success_count:  stats.success_count  || 0,
        failed_count:   stats.failed_count   || 0,
        unique_ips:     stats.unique_ips     || 0,
        unique_devices: stats.unique_devices || 0,
      },
      alerts,
      sessions,
    });
  } catch (error) {
    console.error('Error fetching login activity:', error);
    res.status(500).json({ error: 'Failed to fetch login activity' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/login-activity/all  (admin only)
// Returns paginated login history for ALL users
// ─────────────────────────────────────────────────────────────────────────────
router.get('/all', async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const page     = Math.max(1, parseInt(req.query.page)  || 1);
  const limit    = Math.min(100, parseInt(req.query.limit) || 25);
  const offset   = (page - 1) * limit;
  const status   = req.query.status   || 'all';
  const search   = req.query.search   || '';

  const conditions = [];
  const params     = [];

  if (status !== 'all') { conditions.push('status = ?'); params.push(status); }
  if (search)           { conditions.push('username LIKE ?'); params.push(`%${search}%`); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  try {
    const [rows] = await db.query(
      `SELECT id, username, ip_address, device_type, browser, os,
              status, failure_reason, timestamp
       FROM login_history ${where}
       ORDER BY timestamp DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    const [[{ total }]] = await db.query(
      `SELECT COUNT(*) AS total FROM login_history ${where}`,
      params
    );

    // Quick overview stats
    const [[overview]] = await db.query(
      `SELECT
         SUM(status='Success') AS success_count,
         SUM(status='Failed')  AS failed_count,
         COUNT(DISTINCT username) AS active_users,
         COUNT(DISTINCT ip_address) AS unique_ips
       FROM login_history WHERE timestamp >= NOW() - INTERVAL 7 DAY`
    );

    res.json({
      rows,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
      overview,
    });
  } catch (error) {
    console.error('Error fetching all login activity:', error);
    res.status(500).json({ error: 'Failed to fetch login activity' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/login-activity/session/:sessionId  (revoke a session)
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/session/:sessionId', async (req, res) => {
  const { sessionId } = req.params;
  const username = req.user.username;
  const isAdmin  = req.user.role === 'admin';

  try {
    const condition = isAdmin
      ? 'session_id = ?'
      : 'session_id = ? AND username = ?';
    const args = isAdmin ? [sessionId] : [sessionId, username];

    const [result] = await db.query(
      `UPDATE active_sessions SET is_revoked = 1 WHERE ${condition}`,
      args
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Session not found or not authorized' });
    }

    res.json({ success: true, message: 'Session revoked successfully' });
  } catch (error) {
    console.error('Error revoking session:', error);
    res.status(500).json({ error: 'Failed to revoke session' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/login-activity/history (clear own history — last N days)
// ─────────────────────────────────────────────────────────────────────────────
router.delete('/history', async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const days = parseInt(req.query.days) || 90;
  try {
    const [result] = await db.query(
      `DELETE FROM login_history WHERE timestamp < NOW() - INTERVAL ? DAY`,
      [days]
    );
    res.json({ success: true, deleted: result.affectedRows, message: `Deleted ${result.affectedRows} old records` });
  } catch (error) {
    console.error('Error clearing history:', error);
    res.status(500).json({ error: 'Failed to clear history' });
  }
});

module.exports = router;
