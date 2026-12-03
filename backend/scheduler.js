const cron = require('node-cron');
const _nepaliDatePkg = require('nepali-date-converter');
const db = require('./mysqlClient');
const { emitNotification } = require('./socketBus');
const { pollInboundMail } = require('./services/mailFetcher');
const { runBillGenerationReminder } = require('./services/billReminderService');
const NepaliDate = _nepaliDatePkg.default || _nepaliDatePkg;

function initScheduler() {
  // Schedule a task to run every day at 8:30 PM (20:30)
  // Cron format: minute hour day-of-month month day-of-week
  cron.schedule('30 20 * * *', async () => {
    try {
      const todayBS = new NepaliDate();
      
      // If today is the 6th of the Nepali month
      if (todayBS.getDate() === 6) {
        console.log(`[Scheduler] Triggering monthly bill generation reminder for ${todayBS.format('MMMM DD, YYYY')} BS`);
        
        const message = "Reminder: Please generate the bill for this month.";
        
        const [result] = await db.query(
          'INSERT INTO notifications (message, type, created_by) VALUES (?, ?, ?)',
          [message, 'info', 'system']
        );
        const [rows] = await db.query('SELECT * FROM notifications WHERE id = ?', [result.insertId]);
        emitNotification(rows[0]);

        console.log('[Scheduler] Notification inserted successfully.');
      }
    } catch (error) {
      console.error('[Scheduler] Error running monthly reminder task:', error);
    }
  });

  // Bill generation reminder — runs every minute and matches the configured
  // reminder_notification_time from Bill Config (e.g. "02:45 AM").
  // The service decides internally whether to fire.
  cron.schedule('* * * * *', async () => {
    try {
      await runBillGenerationReminder();
    } catch (error) {
      console.error('[Scheduler] Error running bill generation reminder:', error);
    }
  });

  // Poll the school's inbox (IMAP, configured in Communication ▸ Setup ▸ Email)
  // every 2 minutes for new mail sent TO the school, and drop it straight into
  // the SchoolMailBox inbox. Real-time push (socket event) happens as soon as
  // a mail is found — no need to wait for the user to reopen the page.
  cron.schedule('*/2 * * * *', async () => {
    try {
      await pollInboundMail();
    } catch (error) {
      console.error('[Scheduler] Error polling inbound school mail:', error.message);
    }
  });

  // Also run one poll shortly after startup so new mail isn't stuck waiting
  // up to 2 minutes the first time the server boots.
  setTimeout(() => { pollInboundMail().catch(err => console.error('[Scheduler] Initial mail poll error:', err.message)); }, 15000);

  console.log('Scheduler initialized (Cron jobs started).');
}

module.exports = {
  initScheduler
};
