# Medhavan Academic ERP

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white)](https://expressjs.com/)
[![MySQL](https://img.shields.io/badge/Database-MySQL%208%20%2F%20MariaDB-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Capacitor](https://img.shields.io/badge/Mobile-Capacitor%208-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com/)

**Medhavan Academic ERP** is a full-stack, multi-tenant school and college management platform developed by **Medhavan Technologies Pvt. Ltd.** It unifies academic administration, student records, fee billing & accounting, examinations & tabulation, attendance, timetabling, transportation, communication, a school website CMS, and dedicated Teacher, Student, and Mobile portals in a single codebase.

---

## Key Portals & Modules

### Portals
- **Admin Portal (`src/pages/`)** — Full institutional control covering academics, students, staff, fees, accounting vouchers, exams, transportation, communication, system configuration, and website CMS.
- **Teacher Portal (`src/teacher/`)** — Dedicated workspace with isolated routing/auth for class & subject attendance, homework & evaluations, timetables, exam schedules, marks entry, student remarks, and teacher profile management.
- **Student Portal (`src/student/`)** — Student-facing login and portal access.
- **Mobile App UI (`src/mobile/`)** — Touch-optimized mobile interface packaged with Capacitor (`capacitor.config.ts`) for Android/iOS deployments.

### Core Functional Modules
- **Academic & Timetable Setup** — Academic years, boards, classes, sections, divisions, grades, subjects, subject mappings, class shifts/periods, room allocation, and teacher quotas.
- **Student & Employee Lifecycle** — Admissions, bulk imports, student history, opening balances, sibling links, promotions/passouts/left records, and ID cards.
- **Fee Billing & Finance Accounting** — Fee item setup, item groups, ledger codes, class mappings, exemptions, discounts, concessions, fines (including range fines), manual & group billing, fee returns, income register, ledger groups, ledgers, and double-entry vouchers.
- **Examinations & Results** — Exam types/groups, schedules, shifts, seat planning (room floor layouts, desk stickers, door notices), exam attendance, mark setup & deadline-aware marks entry, comments, printable marksheets, admit cards, and tabulation sheets (including public verification endpoints).
- **Attendance & Homework** — Student daily/subject attendance and employee attendance with Nepali Bikram Sambat (BS) and AD calendar support.
- **Communication & Mailbox** — Announcements, templates, scheduled bill/attendance reminders, SMTP/IMAP school mailbox (with encrypted credentials), feedback, and helpdesk.
- **Transportation & Website CMS** — Routes, stops, vehicles, driver/staff assignment, vehicle expenses, transport pass generation, and a public school website builder (sliders, banners, news, notices, alumni, galleries, and setup).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 8, TypeScript & JavaScript (JSX), React Router 7, Tailwind CSS 4, Lucide Icons, Recharts, Jodit React, Socket.IO Client |
| **Print & Export** | jsPDF, html2pdf.js, html2canvas, ExcelJS, SheetJS (`@e965/xlsx`) |
| **Calendar & Localization** | `nepali-date-converter` (BS/AD dual-date utilities), `react-transliterate` |
| **Mobile Wrapper** | Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`) |
| **Backend** | Node.js, Express 4, MySQL (`mysql2`), Zod validation, JWT (`jsonwebtoken`), `bcryptjs`, Helmet, `express-rate-limit`, Socket.IO, `node-cron`, Multer, Nodemailer, ImapFlow |
| **Testing & Tooling** | Vitest + Testing Library (frontend), Jest (backend), ESLint |

---

## Project Structure

```text
AcademicERP/
├── src/                        # React + Vite frontend
│   ├── pages/                  # Admin portal pages grouped by domain
│   │   ├── AcademicManagement/ # Academic setup, students, employees, schedules, ID cards
│   │   ├── Attendance/         # Student & employee attendance
│   │   ├── Auth/               # Authentication & login views
│   │   ├── Communication/      # Announcements, templates, mailbox, helpdesk
│   │   ├── Dashboard/          # Executive & operational dashboards
│   │   ├── ExaminationManagement/ # Exam setup, seat plans, marks, tabulation
│   │   ├── FeeManagement/      # Fee items, discounts, fines, billing, receipts, ledger
│   │   ├── Public/             # Public seat-view, tabulation & verification pages
│   │   ├── Setup/              # Initial setup views
│   │   ├── SystemConfig/       # App config, finance ledgers/vouchers, roles, security, year closing
│   │   ├── TeacherManagement/  # Employee directory & management
│   │   ├── Transportation/     # Vehicles, routes, stops, student assignments, passes
│   │   └── WebsiteManagement/  # School website CMS
│   ├── teacher/                # Teacher portal app (routes, context, pages)
│   ├── student/                # Student portal app
│   ├── mobile/                 # Capacitor mobile UI modules
│   ├── components/             # Shared UI primitives, DataTable, NepaliDatePicker, PDFViewer
│   ├── Templates/              # Printable AdmitCard, Bill, ExamSeatPlan, IDCard, Marksheet, Receipt, Tabulation
│   ├── hooks/, context/, services/, utils/, config/, data/, assets/
│   └── test/                   # Frontend Vitest setup
├── backend/                    # Express REST API & WebSocket server
│   ├── index.js                # Entry point — mounts routes, middleware, Socket.IO, cron scheduler
│   ├── mysqlClient.js          # MySQL connection pool
│   ├── socketBus.js            # Authenticated Socket.IO event bus
│   ├── scheduler.js            # Scheduled tasks (bill reminders, mail sync)
│   ├── middleware/             # authorize.js, errorHandler.js, validate.js (Zod)
│   ├── routes/                 # Domain-grouped Express routers (see table below)
│   ├── services/               # Fee calculation, group billing, journal posting, mail, fines
│   ├── utils/                  # Auth middleware, role guards, crypto, upload filtering, attendance helpers
│   └── tests/                  # Backend Jest unit tests
├── database/
│   └── migrations/             # Sequential SQL migrations (0001 through 0046)
├── docs/
│   └── API.md                  # Endpoint reference
├── public/                     # Static public images and mobile splash/logo assets
├── scripts/                    # Android/Play Store asset generation helpers
├── ARCHITECTURE.md             # Coding standards, layering, and conventions
├── CONTRIBUTING.md             # Branching, commit conventions, and migration rules
└── SECURITY.md                 # Vulnerability reporting and secret-handling policy
```

### Backend Route Groups (`backend/routes/`)

| Directory / File | Responsibility |
|---|---|
| `auth/` | Authentication, role assignment, teacher credentials, login activity |
| `academic/` | Academic years, boards, classes, sections, divisions, grades, subjects, subject mappings |
| `students/` | Student CRUD, history, opening balances, bulk import |
| `fees/` | Fee items/groups, mappings, discounts, concessions, fines, exemptions, billing, manual billing, ledger, returns, income register |
| `finance/` | Ledger groups, ledgers, miscellaneous fee items, accounting vouchers |
| `exams/` | Exam types/groups, period config, shifts, schedules, seat plans, attendance, mark setup/entry, comments, tabulation, public views |
| `schedule/` | Class shifts, periods, schedules, rooms, teacher quotas, assignments |
| `attendance/` | Student & employee attendance tracking |
| `communication/` | Announcements, templates, dispatch, dashboard, mailbox, messages, feedback, helpdesk, student remarks |
| `teacher_portal/` | Teacher portal endpoints and teacher records |
| `system/` | System/app config, communication settings, dashboard stats, panels, photos, shared files, year closing |
| `websitemanagement/` | Public website & CMS endpoints (core info, academic, achievements, engagement, media, pages, setup) |
| `homework.js` & `transportation.js` | Homework workflows and transportation management |

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**
- **MySQL 8.x** or **MariaDB**

### 1. Clone and install dependencies
```bash
git clone https://github.com/itsuttamsah/AcademicERP.git
cd AcademicERP

# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..
```

### 2. Configure environment variables
Copy the template files and fill in your local values (**never commit `.env` or `backend/.env`**):
```bash
cp .env.example .env
cp backend/.env.example backend/.env
```
Key backend variables in `backend/.env`:
- `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` — MySQL connection details
- `PORT`, `NODE_ENV` — Express server port (default `5000`) and environment
- `JWT_SECRET` — Required 32+ byte random secret for signing auth tokens
- `COMM_ENCRYPTION_KEY` — 32-byte hex key used to AES-256 encrypt stored SMTP/SMS credentials

### 3. Initialize the database
Create your MySQL database (matching `DB_NAME` in `backend/.env`), then apply the numbered migrations in `database/migrations/` in numeric order (`0001` through `0046`):
```bash
for f in database/migrations/[0-9]*.sql; do
  mysql -u root -p your_db_name < "$f"
done
```
> **Note:** See [`database/migrations/README.md`](database/migrations/README.md) for schema details. Do not run `SiblingTable.sql` as part of automated migration loops—it is a legacy one-off file without existence guards.

### 4. Start development servers
```bash
# Terminal 1 — Backend API (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — Frontend Vite dev server (from project root)
npm run dev
```

---

## Scripts & Testing

### Frontend (project root)
| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run lint` | Run ESLint across the frontend |
| `npm test` | Run Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run cap:sync` | Build web bundle and sync Capacitor mobile assets |
| `npm run cap:android` | Build, sync, and open the Android project in Android Studio |

### Backend (`backend/`)
| Command | Purpose |
|---|---|
| `npm run dev` | Start Express API with `node --watch` |
| `npm start` | Start Express API in production mode |
| `npm test` | Run Jest unit tests |

---

## Documentation & Policies
- **Architecture & Coding Standards:** [`ARCHITECTURE.md`](ARCHITECTURE.md)
- **API Endpoint Reference:** [`docs/API.md`](docs/API.md)
- **Database Migrations:** [`database/migrations/README.md`](database/migrations/README.md)
- **Contributing Guidelines:** [`CONTRIBUTING.md`](CONTRIBUTING.md)
- **Security Policy:** [`SECURITY.md`](SECURITY.md)

---

## Security & Data Handling
- Runtime uploads (`backend/uploads/`), environment secrets (`.env`, `backend/.env`), signing keystores (`*.keystore`, `key.properties`), local test dumps (`database/test_db.sql`), and deployment/tenant overrides are excluded via [`.gitignore`](.gitignore).
- Never commit live student/staff records, credentials, or production secrets. Please review [`SECURITY.md`](SECURITY.md) before reporting vulnerabilities.
