// backend/index.js
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const http = require('http');
const socketBus = require('./socketBus');

const helmet = require('helmet');
const path = require('path');

const cookieParser = require('cookie-parser');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Security headers
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// CORS policy
const allowedOrigins = [
  'https://erp.suhanischool.edu.np',
  'https://test.uttamsah.com.np',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost',
  'https://localhost',
  'capacitor://localhost',
  'ionic://localhost'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?$/.test(origin);
    const isTrustedDomain = /^https:\/\/([a-zA-Z0-9-]+\.)*(suhanischool\.edu\.np|uttamsah\.com\.np)$/.test(origin);
    const isMobileScheme = origin.startsWith('capacitor://') || origin.startsWith('ionic://');

    if (
      allowedOrigins.includes(origin) ||
      isLocalhost ||
      isTrustedDomain ||
      isMobileScheme
    ) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Not allowed by CORS'), false);
  },
  credentials: true
}));

app.use(cookieParser());
app.use(express.json());

// Rate Limiting Protection
const rateLimit = require('express-rate-limit');

// General API rate limiter (protects server against DoS and abusive load)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1500, // max 1500 requests per 15 min per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

// Stricter rate limiter for unauthenticated public endpoints
const publicLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1500,
  skip: (req) => {
    const ip = req.ip || req.connection?.remoteAddress || '';
    return ip.includes('127.0.0.1') || ip === '::1' || process.env.NODE_ENV !== 'production';
  },
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests to public endpoints, please try again later.' }
});

app.use('/api/public/', publicLimiter);
app.use('/api/', apiLimiter);

app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox");
  }
}));

// Health check / connectivity ping endpoint
app.get('/api/ping', (req, res) => res.status(200).json({ ok: true, timestamp: Date.now() }));

// Import routes
const authRouter = require('./routes/auth/auth');
const authMiddleware = require('./utils/authMiddleware');
const studentsRouter = require('./routes/students/students');
const roomsRouter = require('./routes/schedule/rooms');
const examsRouter = require('./routes/exams/exams');
const assignmentsRouter = require('./routes/schedule/assignments');
const configRouter = require('./routes/system/config');
const academicYearsRouter = require('./routes/academic/academic_years');
const boardsRouter = require('./routes/academic/boards');
const classesRouter = require('./routes/academic/classes');
const sectionsRouter = require('./routes/academic/sections');
const genericCategoriesRouter = require('./routes/academic/generic_categories');
const teachersRouter = require('./routes/teacher_portal/teachers');
const importRouter = require('./routes/students/import');
const subjectsRouter = require('./routes/academic/subjects');
const subjectMappingsRouter = require('./routes/academic/subject_mappings');
const examTypesRouter = require('./routes/exams/exam_types');
const examTypeGroupsRouter = require('./routes/exams/exam_type_groups');
const reExamTypesRouter = require('./routes/exams/re_exam_types');
const parentExamGroupsRouter = require('./routes/exams/parent_exam_groups');
const examShiftsRouter = require('./routes/exams/exam_shifts');
const examPeriodConfigRouter = require('./routes/exams/exam_period_config');
const examSchedulesRouter = require('./routes/exams/exam_schedules');
const examSeatPlanRouter = require('./routes/exams/exam_seat_plan');
const examSetupRouter = require('./routes/exams/exam_setup');
const examAttendanceRouter = require('./routes/exams/exam_attendance');
const attendanceRouter = require('./routes/attendance/attendance');
const dashboardRouter = require('./routes/system/dashboard');
const panelsRouter = require('./routes/system/panels');
const photosRouter = require('./routes/system/photos');
const sharedFilesRouter = require('./routes/system/shared_files');
const classShiftsRouter = require('./routes/schedule/class_shifts');
const classPeriodsRouter = require('./routes/schedule/class_periods');
const teacherQuotasRouter = require('./routes/schedule/teacher_quotas');
const classSchedulesRouter = require('./routes/schedule/class_schedules');
const yearClosingRouter = require('./routes/system/year_closing');
const assignRolesRouter = require('./routes/auth/assign_roles');
const studentHistoryRouter = require('./routes/students/student_history');
const seatViewPublicRouter = require('./routes/exams/seat_view_public');
const seatViewPublishRouter = require('./routes/exams/seat_view_publish');
const feeItemGroupsRouter = require('./routes/fees/fee_item_groups');
const feeItemsRouter = require('./routes/fees/fee_items');
const feeSetupConfigRouter = require('./routes/fees/fee_setup_config');
const discountsRouter = require('./routes/fees/discounts');
const concessionsRouter = require('./routes/fees/concessions');
const feeFinesRouter = require('./routes/fees/fee_fines');
const teacherCredentialsRouter = require('./routes/auth/teacher_credentials');
const appConfigRouter = require('./routes/system/app_config');
const loginActivityRouter = require('./routes/auth/login_activity');
const teacherPortalRouter = require('./routes/teacher_portal/teacher_portal');
const homeworkRouter = require('./routes/homework');
const divisionsRouter = require('./routes/exams/divisions');
const gradesRouter = require('./routes/academic/grades');
const examCommentsRouter = require('./routes/exams/exam_comments');
const markSetupRouter = require('./routes/exams/mark_setup');
const markEntryRouter = require('./routes/exams/mark_entry');
const tabulationRouter = require('./routes/exams/tabulation');
const billSetupConfigRouter = require('./routes/fees/bill_setup_config');
const billingRouter = require('./routes/fees/billing');
const feeExemptionsRouter = require('./routes/fees/fee_exemptions');
const feeReturnsRouter = require('./routes/fees/fee_returns');
const manualBillingRouter = require('./routes/fees/manual_billing');
const feeDebitRouter = require('./routes/fees/fee_debit');
const studentOpeningRouter = require('./routes/students/student_opening');
const transportationRouter = require('./routes/transportation');
const academicSetupConfigRouter = require('./routes/academic/academic_setup_config');




const feeLedgerCodesRouter = require('./routes/fees/fee_ledger_codes');
const ledgerGroupsRouter = require('./routes/finance/ledger_groups');
const ledgersRouter = require('./routes/finance/ledgers');
const vouchersRouter = require('./routes/finance/vouchers');



const feeLedgerRouter = require('./routes/fees/fee_ledger');
const feeLedgerPublicRouter = require('./routes/fees/fee_ledger_public');
const incomeRegisterRouter = require('./routes/fees/income_register');


const voucherTypesRouter = require('./routes/fees/voucher_types');
const publicWebsiteRouter = require('./routes/websitemanagement/publicWebsite');
const websiteManagementRouter = require('./routes/websitemanagement');



const dbClient = require('./mysqlClient');

// Public version endpoint for mobile app update checks (accessible before and after login)
app.get('/api/app-config/version', async (req, res) => {
  try {
    let latestVersion = '1.0.5';
    let forceUpdate = false;
    let playStoreUrl = 'https://play.google.com/store/apps/details?id=com.suhanitechnologies.suhanischool';
    let releaseNotes = 'New features, improved performance, and bug fixes.';
    try {
      const [rows] = await dbClient.query(
        "SELECT config_key, config_value FROM form_config WHERE config_key IN ('mobile_app_version', 'mobile_force_update', 'mobile_playstore_url', 'mobile_release_notes')"
      );
      rows.forEach(r => {
        if (r.config_key === 'mobile_app_version' && r.config_value) latestVersion = r.config_value;
        if (r.config_key === 'mobile_force_update') forceUpdate = r.config_value === '1' || r.config_value === 'true';
        if (r.config_key === 'mobile_playstore_url' && r.config_value) playStoreUrl = r.config_value;
        if (r.config_key === 'mobile_release_notes' && r.config_value) releaseNotes = r.config_value;
      });
    } catch (_) {}
    res.json({ latestVersion, forceUpdate, playStoreUrl, releaseNotes });
  } catch (err) {
    res.json({
      latestVersion: '1.0.5',
      forceUpdate: false,
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.suhanitechnologies.suhanischool',
      releaseNotes: 'Update available.',
    });
  }
});
app.use('/api/public/website', publicWebsiteRouter);
app.use('/api/auth', authRouter);
app.use(authMiddleware);
app.use('/api/seat-view', seatViewPublicRouter);
app.use('/api/config', configRouter);
app.use('/api/academic-setup-config', academicSetupConfigRouter);



app.use('/api/fee-ledger', authMiddleware, feeLedgerRouter);
app.use('/api/income-register', authMiddleware, incomeRegisterRouter);


app.use('/api/students', studentsRouter);
app.use('/api/rooms', roomsRouter);
app.use('/api/exams', examsRouter);
app.use('/api/assignments', assignmentsRouter);
app.use('/api/system', configRouter);
app.use('/api/academic-years', academicYearsRouter);
app.use('/api/boards', boardsRouter);
app.use('/api/classes', classesRouter);
app.use('/api/sections', sectionsRouter);
app.use('/api/generic-categories', genericCategoriesRouter);
app.use('/api/teachers', teachersRouter);
app.use('/api/import', importRouter);
app.use('/api/subjects', subjectsRouter);
app.use('/api/subject-mappings', subjectMappingsRouter);
app.use('/api/exam-types', examTypesRouter);
app.use('/api/exam-type-groups', examTypeGroupsRouter);
app.use('/api/re-exam-types', reExamTypesRouter);
app.use('/api/parent-exam-groups', parentExamGroupsRouter);
app.use('/api/exam-shifts', examShiftsRouter);
app.use('/api/exam-period-config', examPeriodConfigRouter);
app.use('/api/exam-schedules', examSchedulesRouter);
app.use('/api/exam-seat-plan', examSeatPlanRouter);
app.use('/api/exam-setup', examSetupRouter);
app.use('/api/exam-attendance', examAttendanceRouter);
const employeeAttendanceRouter = require('./routes/attendance/employee_attendance');
app.use('/api/attendance', employeeAttendanceRouter);
app.use('/api/attendance', attendanceRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/panels', panelsRouter);
app.use('/api/photos', photosRouter);
app.use('/api/shared-files', sharedFilesRouter);
app.use('/api/class-shifts', classShiftsRouter);
app.use('/api/class-periods', classPeriodsRouter);
app.use('/api/teacher-quotas', teacherQuotasRouter);
app.use('/api/class-schedules', classSchedulesRouter);
app.use('/api/year-closing', yearClosingRouter);
app.use('/api/grades', gradesRouter);
app.use('/api/exam-comments', examCommentsRouter);
app.use('/api/mark-setups', markSetupRouter);
app.use('/api/mark-entries', markEntryRouter);
app.use('/api/tabulation', tabulationRouter);






app.use('/api/fee-ledger-codes', feeLedgerCodesRouter);
app.use('/api/fee-items', feeItemsRouter);
app.use('/api/fee-setup-config', feeSetupConfigRouter);
const feeMappingsRouter = require('./routes/fees/fee_mappings');
app.use('/api/fee-mappings', feeMappingsRouter);
const feeSummaryRouter = require('./routes/fees/fee_summary');
app.use('/api/fee-summary', feeSummaryRouter);
app.use('/api/ledger-groups', authMiddleware, ledgerGroupsRouter);
app.use('/api/ledgers', authMiddleware, ledgersRouter);
app.use('/api/vouchers', authMiddleware, vouchersRouter);
const miscFeeItemsRouter = require('./routes/finance/miscellaneous-fee-items');
app.use('/api/miscellaneous-fee-items', authMiddleware, miscFeeItemsRouter);


app.use('/api/voucher-types', authMiddleware, voucherTypesRouter);


app.use('/api/teacher-credentials', teacherCredentialsRouter);
app.use('/api/app-config', appConfigRouter);
app.use('/api/login-activity', loginActivityRouter);
app.use('/api/teacher-portal', teacherPortalRouter);
app.use('/api/website', websiteManagementRouter);
app.use('/api/homework', homeworkRouter);
app.use('/api/assign-roles', assignRolesRouter);
app.use('/api/student-history', studentHistoryRouter);
app.use('/api/seat-view-publish', seatViewPublishRouter);
app.use('/api/fee-item-groups', feeItemGroupsRouter);
app.use('/api/discounts', discountsRouter);
app.use('/api/concessions', concessionsRouter);
app.use('/api/fee-fines', feeFinesRouter);
app.use('/api/divisions', divisionsRouter);
app.use('/api/exams/divisions', divisionsRouter);
app.use('/api/bill-setup-config', billSetupConfigRouter);
app.use('/api/billing', billingRouter);
app.use('/api/fee-exemptions', feeExemptionsRouter);
app.use('/api/fee-returns', feeReturnsRouter);
app.use('/api/manual-billing', manualBillingRouter);
app.use('/api/fee-debit', feeDebitRouter);
app.use('/api/student-opening', studentOpeningRouter);
app.use('/api/transportation', authMiddleware, transportationRouter);
// Communication routes
app.use('/api/announcements', require('./routes/communication/announcements'));
app.use('/api/messages', require('./routes/communication/messages'));
app.use('/api/mailbox', require('./routes/communication/mailbox'));
app.use('/api/comm-templates', require('./routes/communication/comm_templates'));
app.use('/api/feedback', require('./routes/communication/feedback'));
app.use('/api/helpdesk', require('./routes/communication/helpdesk'));
app.use('/api/communication/student-remarks', require('./routes/communication/student_remarks'));
app.use('/api/communication/dashboard', require('./routes/communication/dashboard'));
app.use('/api/comm-settings', require('./routes/system/comm_settings'));
app.use('/api/dispatch', require('./routes/communication/dispatch'));


// Serve frontend static files with correct MIME types
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath, {
  setHeaders: (res, filePath) => {
    // Force correct MIME types
    if (filePath.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    } else if (filePath.endsWith('.css')) {
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    } else if (filePath.endsWith('.wasm')) {
      res.setHeader('Content-Type', 'application/wasm');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    } else if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    } else if (filePath.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    } else if (filePath.endsWith('.html')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }

    // Add cache control headers
    if (filePath.includes('/assets/')) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    } else {
      // index.html must never be cached so browsers always get the latest
      // bundle filename after a rebuild.
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

// Centralized error handling middleware
app.use(errorHandler);

// SPA routing: serve index.html for all non-API, non-file routes
app.get('*', (req, res) => {
  // Only serve index.html for GET requests to the frontend
  if (req.method === 'GET' && !req.path.startsWith('/api/')) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.sendFile(path.join(distPath, 'index.html'));
  } else {
    res.status(404).json({ error: 'Not found' });
  }
});

const PORT = process.env.BACKEND_PORT || process.env.PORT || 5000;
const server = http.createServer(app);

// Real-time push (notification bell, incoming SchoolMailBox mail)
socketBus.init(server);

server.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);

  // Initialize cron jobs (monthly reminders + incoming mail polling)
  const { initScheduler } = require('./scheduler');
  initScheduler();
});