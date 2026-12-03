# Migrations

Run the numbered files in numeric order with
`npm --prefix backend run migrate`. The runner creates a `schema_migrations`
table and records each file only after all of its statements succeed, so it
can resume after an interruption. Use `npm --prefix backend run migrate:status`
to see which numbered files are still pending.

The numbered migration files are intended to be repeatable (`CREATE TABLE IF
NOT EXISTS` and guarded `ALTER TABLE`s where used), so the runner can also be
started against a database that already contains part of the schema. Do not
run `SiblingTable.sql` through the runner; it is a one-off legacy statement
without existence checks.

| File | Domain | Tables |
|---|---|---|
| `0001_auth_schema.sql` | Users, login history, coordinator/HOD role assignment | 6 |
| `0002_academic_schema.sql` | Academic years, boards, classes, sections, subjects | 9 |
| `0003_students_schema.sql` | Student records, history, siblings, exemptions | 5 |
| `0004_attendance_schema.sql` | Attendance recording | 3 |
| `0005_schedule_schema.sql` | Class periods/schedules/shifts, teacher quotas | 8 |
| `0006_fees_schema.sql` | Fee items, discounts, concessions, fines, billing | 25 |
| `0007_exams_schema.sql` | Exam setup, seat plans, marks, tabulation | 31 |
| `0008_teacher_portal_schema.sql` | Teacher records | 1 |
| `0009_system_schema.sql` | App config, notifications, activity log, misc | 11 |
| `0010_fees_addendum_schema.sql` | `fee_ledger_credits`, `payment_allocations` — self-created by `fee_ledger.js`, missing from the original export | 2 |
| `0027_finance_default_groups_ledgers.sql` | Finance ledger groups and ledgers, plus default seed data | 2 |
| `0029_discount_assignment_model.sql` | Year-scoped discount assignments, Student Wise overrides, multi-month discount storage | 2 tables + 1 column |
| `0030_remove_legacy_discount_mappings.sql` | Removes obsolete discount assignment tables | 3 |
| `0031_fee_finance_support_tables.sql` | Vouchers and miscellaneous fee item metadata | 2 |

**Source of truth:** these 9 files were generated from a full structure-only
export of the live database (`school.sql`, phpMyAdmin, no data) on 2026-07-19,
then split by domain to match `backend/routes/`. All 99 tables and 74 foreign
keys were verified by actually running these files against a fresh MySQL/MariaDB
instance, twice in a row (to confirm re-running is a safe no-op).

An earlier draft migration (built from separate hand-written fee-related SQL
files, before this export existed) has been retired — every table it defined
also exists here with the real, current column set, so keeping both would
risk the old draft "winning" on a fresh install via `IF NOT EXISTS`.

`0010_fees_addendum_schema.sql` was added after a per-folder documentation
pass over `src/pages/FeeManagement` turned up two tables
(`fee_ledger_credits`, `payment_allocations`) that `fee_ledger.js` creates
for itself at startup but that weren't in the original `school.sql` export
(that route was added after the export was taken). Definitions were copied
directly from the route file's own `CREATE TABLE` statements, not guessed.

`0029_discount_assignment_model.sql` adds year-scoped Discount Master Wise
student assignments, Student Wise fee-item overrides, and multi-month discount
storage. Legacy discount mapping tables remain available during migration.

**Adding a new migration:** use the next available numeric file. Use
`CREATE TABLE IF NOT EXISTS` for new tables; for `ALTER TABLE` changes,
guard them by checking `INFORMATION_SCHEMA` first (see the pattern that
used to live in the retired fee/billing migration if you need a template).
