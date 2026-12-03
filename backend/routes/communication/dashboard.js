// backend/routes/communication/dashboard.js
// Aggregated, live stats for the Communication Dashboard overview page.
// Every figure here is computed from the real communication tables
// (comm_messages, comm_announcements, notifications, helpdesk_tickets)
// instead of being hardcoded in the frontend.
const express = require('express');
const router = express.Router();
const db = require('../../mysqlClient');

// Small helper — runs a query and returns a fallback value instead of
// throwing, so one missing/renamed column doesn't take down the whole
// dashboard. Each stat degrades independently.
async function safeCount(sql, params = [], fallback = 0) {
  try {
    const [rows] = await db.query(sql, params);
    const val = rows?.[0] ? Object.values(rows[0])[0] : fallback;
    return Number(val) || 0;
  } catch (err) {
    console.error('[Comm Dashboard] query failed:', err.message);
    return fallback;
  }
}

// ── GET /api/communication/dashboard/stats ─────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const [
      unreadMessages,
      messagesToday,
      activeAnnouncements,
      announcementsExpiringSoon,
      notificationsToday,
      openTickets,
      highPriorityOpenTickets,
      pendingFeedback,
    ] = await Promise.all([
      safeCount(`SELECT COUNT(*) FROM comm_messages WHERE is_read = 0`),
      safeCount(`SELECT COUNT(*) FROM comm_messages WHERE DATE(created_at) = CURDATE()`),
      safeCount(`SELECT COUNT(*) FROM comm_announcements WHERE expiry_date IS NULL OR expiry_date >= CURDATE()`),
      safeCount(`SELECT COUNT(*) FROM comm_announcements WHERE expiry_date IS NOT NULL AND expiry_date >= CURDATE() AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 3 DAY)`),
      safeCount(`SELECT COUNT(*) FROM notifications WHERE DATE(created_at) = CURDATE()`),
      safeCount(`SELECT COUNT(*) FROM helpdesk_tickets WHERE status <> 'Resolved'`),
      safeCount(`SELECT COUNT(*) FROM helpdesk_tickets WHERE status <> 'Resolved' AND priority = 'High'`),
      safeCount(`SELECT COUNT(*) FROM feedback WHERE status = 'New'`),
    ]);

    res.json({
      unreadMessages,
      messagesToday,
      activeAnnouncements,
      announcementsExpiringSoon,
      notificationsToday,
      openTickets,
      highPriorityOpenTickets,
      pendingFeedback,
    });
  } catch (err) {
    console.error('[Comm Dashboard] GET /stats error:', err.message);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// ── GET /api/communication/dashboard/activity ───────────────────────────────
// Merges recent notifications (messages, help tickets, feedback) with
// recent announcements into a single, time-sorted activity feed.
router.get('/activity', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 8, 25);

    let notifRows = [];
    try {
      const [rows] = await db.query(
        `SELECT id, message, type, created_by, link, created_at
         FROM notifications ORDER BY created_at DESC LIMIT ?`,
        [limit]
      );
      notifRows = rows;
    } catch (err) {
      console.error('[Comm Dashboard] notifications query failed:', err.message);
    }

    let annRows = [];
    try {
      const [rows] = await db.query(
        `SELECT * FROM comm_announcements ORDER BY id DESC LIMIT ?`,
        [limit]
      );
      annRows = rows;
    } catch (err) {
      console.error('[Comm Dashboard] announcements query failed:', err.message);
    }

    const typeLabel = { message: 'Message', helpdesk: 'Ticket', feedback: 'Feedback' };

    const fromNotifications = notifRows.map(n => ({
      id: `notif-${n.id}`,
      type: typeLabel[n.type] || 'Notification',
      title: n.message,
      author: n.created_by || 'System',
      target: null,
      time: n.created_at,
      link: n.link || null,
    }));

    const fromAnnouncements = annRows.map(a => ({
      id: `ann-${a.id}`,
      type: 'Announcement',
      title: a.title,
      author: a.author_name || 'Admin',
      target: a.target_audience || null,
      time: a.created_at || a.publish_date,
      link: '/communication/announcements',
    }));

    const merged = [...fromNotifications, ...fromAnnouncements]
      .filter(item => item.time)
      .sort((a, b) => new Date(b.time) - new Date(a.time))
      .slice(0, limit);

    res.json(merged);
  } catch (err) {
    console.error('[Comm Dashboard] GET /activity error:', err.message);
    res.status(500).json({ error: 'Failed to fetch recent activity' });
  }
});

module.exports = router;
