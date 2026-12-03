# Medhavan Academic ERP

A multi-school SaaS ERP platform by **Medhavan Technologies Pvt. Ltd.** It is
not built for any single school — it's designed to onboard and serve multiple
schools as tenants. Covers student records, fee management/billing, exams &
mark entry, attendance, scheduling, and a separate teacher portal.

## Stack

- **Frontend:** React (Vite) + TypeScript/JS mixed, Tailwind CSS
- **Backend:** Node.js + Express, MySQL (via `mysql2`)
- **Hosting:** cPanel, deployed as a Node app behind Apache with a `.htaccess` proxy

## Project layout

```
Deploy/
├── src/                    Frontend (React/Vite)
│   ├── pages/               Feature pages, grouped by domain (FeeManagement, ExaminationManagement, ...)
│   ├── components/          Shared/reusable UI components
│   ├── teacher/              Isolated teacher-portal app (own routing, own auth token)
│   ├── Templates/           Print templates (marksheets, admit cards, tabulation charts)
│   ├── context/, hooks/, services/, utils/, config/
├── backend/                 Backend (Express API)
│   ├── index.js              App entry — mounts every route module, starts the cron scheduler
│   ├── mysqlClient.js         MySQL connection pool
│   ├── routes/               API routes, grouped by domain (see below)
│   ├── services/              Business-logic modules used by routes (e.g. fee calculation)
│   ├── utils/                 Shared backend helpers (auth middleware, attendance calc, etc.)
│   ├── scripts/               One-off backend maintenance scripts
│   ├── uploads/                Runtime file storage (photos, documents) — NOT source, gitignored
│   └── tests/
├── database/
│   └── migrations/           Numbered SQL migration files, run in order
├── docs/
│   └── API.md                Auto-generated list of every API endpoint
├── scripts/
│   └── dev-tools/            Scratch/debug scripts — not part of the running app
└── dist/, public/            Build output and static assets
```

### Backend route groups (`backend/routes/`)

| Folder | Covers |
|---|---|
| `auth/` | Login, role assignment, teacher credential generation, login activity log |
| `academic/` | Academic years, boards, classes, sections, divisions, grades, subjects, generic setup |
| `students/` | Student records, history, opening balances, bulk import |
| `fees/` | Fee items, fee mapping/exceptions, item groups, discounts, concessions, fines, billing, fee ledger |
| `exams/` | Exam types/schedules/seat plans, mark setup & entry, tabulation, public verification pages |
| `schedule/` | Class periods/schedules/shifts, teacher quotas, room & assignment setup |
| `attendance/` | Attendance recording and reports |
| `teacher_portal/` | Teacher-facing endpoints and teacher record management |
| `system/` | App config, dashboard stats, year-end closing, panels, photo/file uploads |

See `docs/API.md` for the full endpoint list per file. Regenerate it after
adding routes with `python3 scripts/dev-tools/gen_api_docs.py`.

## Local setup

1. **Clone and install:**
   ```bash
   npm install                 # frontend deps, from project root
   cd backend && npm install   # backend deps
   ```

2. **Environment variables** — copy the examples and fill in your own local values:
   ```bash
   cp .env.example .env                    # frontend build config
   cp backend/.env.example backend/.env    # backend DB config
   ```
   **Never commit a filled-in `.env`.** Both are gitignored; only the
   `.env.example` templates should ever be in version control.

3. **Database:** create the DB named in `backend/.env`, then apply every
   migration in `database/migrations/` in order (lowest number first —
   `0001` through `0009` cover the full baseline schema, grouped by domain,
   sourced from a live structure export so they match the real app):
   ```bash
   for f in database/migrations/*.sql; do mysql -u root -p your_db_name < "$f"; done
   ```
   Each file is idempotent (`CREATE TABLE IF NOT EXISTS`) — safe to re-run
   on a database that already has some or all of these tables.

4. **Run it:**
   ```bash
   cd backend && npm run dev     # backend on http://localhost:5000
   npm run dev                    # frontend (from project root) on Vite's dev port
   ```

## Adding a new feature

1. **New API endpoint:** add/extend a file in `backend/routes/<domain>/`,
   then mount it in `backend/index.js` if it's a new file. Run
   `python3 scripts/dev-tools/gen_api_docs.py` afterward to refresh the docs.
2. **New DB table/column:** add a new numbered file to `database/migrations/`
   (next number after `0009`, e.g. `0010_your_change.sql`). Always use
   `CREATE TABLE IF NOT EXISTS`, and guard `ALTER TABLE` changes by
   checking `INFORMATION_SCHEMA` first, so migrations stay safe to re-run.
3. **New frontend page:** add it under `src/pages/<Domain>/`, matching the
   existing grouping.

## Data handling notes

- `backend/uploads/` holds real student and teacher documents (photos, ID
  scans). This is live personal data, not source code — it's gitignored and
  should be backed up/restricted separately from the codebase, never zipped
  up and shared casually.
- `backend/.env` holds real database credentials — same rule: never shared,
  never committed, never zipped alongside the code.

## Deployment (cPanel)

Deployment follows a versioned cycle: `mysqldump` backup → `npx vite build`
→ package as `.tar.gz` → upload and extract on cPanel → run
`~/nodevenv/<your-domain>/backend/20/bin/npm install` → restart
the Node app. Ask the project owner for the current deploy checklist and
per-tenant hosting details if you're doing this for the first time.
