# 🏛️ Medhavan Academia Architecture & Engineering Guide

Welcome to the **Medhavan Academia** ERP codebase. This document outlines the architectural patterns, directory conventions, and coding standards used across the application to ensure clean, maintainable, and scalable enterprise code.

---

## 🏗️ 1. High-Level Architecture Overview

Medhavan Academia is an enterprise-grade School & College Management System built as a modern client-server architecture:

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Layer                          │
│  React 19 + Vite + TypeScript / Tailwind CSS / Capacitor    │
└──────────────────────────────┬──────────────────────────────┘
                               │  REST API (JSON) + WebSockets
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend Layer                          │
│   Node.js (Express) + Zod Validation + Auth Middleware      │
└──────────────────────────────┬──────────────────────────────┘
                               │  Parameterized MySQL Pool
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                     Database Layer                          │
│                 MySQL 8.x / MariaDB                         │
└─────────────────────────────────────────────────────────────┘
```

---

## 📁 2. Directory Structure Conventions

### Frontend (`/src`)
* `components/`: Global, reusable UI components (`ui/Button.jsx`, `DataTable.jsx`, `ConfirmDialog.jsx`, `Navbar.tsx`).
* `context/`: Application-wide React contexts (`ScheduleContext.jsx`).
* `pages/`: Page containers organized strictly by domain:
  * `AcademicManagement/`: Classes, sections, subjects, academic years, student/teacher records.
  * `ExaminationManagement/`: Exam setup, seat plans, mark entries, tabulation charts.
  * `FeeManagement/`: Fee item setup, discounts, concessions, fines, vouchers, receipts, ledger.
  * `Attendance/`: Student & employee daily/exam attendance.
  * `Communication/`: Announcements, templates, mailbox, feedback, helpdesk.
  * `Transportation/`: Routes, stops, vehicles, student assignments, passes.
  * `WebsiteManagement/`: School public website CMS.
  * `SystemConfig/`: General setup, finance ledgers/vouchers, user roles, security, year closing.
* `teacher/`, `student/`, `mobile/`: Dedicated portal apps for teachers, students, and mobile/Capacitor.
* `services/` & `utils/`: API client instances, date converters (BS/AD), formatters.

### Backend (`/backend`)
* `routes/`: Express route handlers grouped by domain (`academic/`, `attendance/`, `auth/`, `communication/`, `exams/`, `fees/`, `finance/`, `schedule/`, `students/`, `system/`, `teacher_portal/`, `websitemanagement/`, plus `homework.js` and `transportation.js`).
* `middleware/`: Reusable Express middleware (`validate.js`, `errorHandler.js`, `authorize.js`).
* `services/`: Complex business calculations (e.g. `feeCalculationService.js`, `journalPostingService.js`, `groupBillService.js`, `rangeFineService.js`).
* `utils/`: Auth middleware (`authMiddleware.js`, `requireRole.js`), crypto, date/attendance helpers, upload filters.
* `mysqlClient.js`: Centralized MySQL connection pool with promise wrappers.

---

## 🛡️ 3. Backend Coding Standards & Best Practices

### A. Request Validation with Zod
Never trust raw input from `req.body` or `req.query`. Always define a schema and use the `validate` middleware:
```javascript
const { z } = require('zod');
const validate = require('../../middleware/validate');

const createClassSchema = z.object({
  className: z.string().min(1, 'Class name is required').max(100),
  academic_year_id: z.number().int().positive().nullable().optional(),
  order_no: z.number().int().nonnegative().optional().default(0),
  is_active: z.boolean().optional().default(true),
});

router.post('/', validate(createClassSchema), async (req, res, next) => {
  try {
    const { className, academic_year_id, order_no, is_active } = req.body;
    // Execute database logic...
  } catch (err) {
    next(err); // Centralized error handler catches and formats this
  }
});
```

### B. Standardized API Response Format
All API endpoints should adhere to a predictable response shape:
* **Success**: `{ success: true, data: ..., message?: "..." }`
* **Error**: `{ success: false, error: "Human readable message", details?: [...] }`

### C. SQL Safety
* Always use parameterized queries: `db.query('SELECT * FROM students WHERE id = ?', [id])`.
* Never concatenate raw user input into SQL queries.

---

## 🎨 4. Frontend & Styling Standards

### A. CSS Strategy
1. **Design Tokens**: Standard colors, shadows, and spacing are defined in `src/index.css` under `:root`.
2. **Component UI First**: Build pages using reusable primitives (`Button`, `SearchInput`, `EntriesSelect`, `Modal`) in `src/components/ui/`.
3. **No Unscoped Global CSS**: Avoid adding random global classes into `index.css`. Use Tailwind utilities or scoped CSS Modules (`Page.module.css`).

### B. Component Decomposition (Keep Pages < 200 Lines)
Large pages should be decomposed into three primary sub-parts:
1. `Page.jsx`: The page controller/container handling data flow.
2. `components/PageTable.jsx`: Presentation layer for data rendering and actions.
3. `components/PageFormModal.jsx`: Form input handling and local validation.

---

## 🧪 5. Testing & Quality Assurance
* Run frontend tests: `npm test`
* Run backend tests: `cd backend && npm test`
* Verify build: `npm run build`
