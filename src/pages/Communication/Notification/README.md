# Notifications

Full management view (search, filter, compose, mark read, delete, bulk-clear)
for the app's notification system. Lives under
`src/pages/Communication/Notification/`.

**Status: rebuilt from a static/hardcoded mock into a real, database-backed
feature** (previously `NotificationPage.jsx` at the Communication root
rendered 4 fixed notification objects from local state — no backend calls
at all).

## Important design decision — this does NOT get its own table or route file

Unlike Mailbox, notifications were **not** a green-field feature. A real,
already-working `notifications` table and API already existed at
`/api/panels/notifications` (`backend/routes/system/panels.js`), and it
already had two live consumers:

- **`src/components/Navbar.tsx`** — the bell icon dropdown in the top bar
- **`src/pages/Dashboard/DashboardPage.tsx`** — the dashboard's notification
  side panel

It's also fed automatically by **`backend/scheduler.js`**, which inserts real
system notifications on a cron schedule (e.g. a monthly billing reminder,
attendance-absence alerts).

Rather than create a second, parallel `comm_notifications` table (which
would immediately fragment into two different sources of truth showing
different data for the same concept), this page was built as a **richer
front-end on the same shared backend**. Every notification created,
read, or deleted here is the exact same row the Navbar bell and Dashboard
panel already show — nothing is duplicated.

## What changed in the backend to support this page

All changes are in the existing `backend/routes/system/panels.js` — no new
route file, no new mount in `index.js`. All changes are additive; the two
existing consumers (Navbar, Dashboard) call the same endpoints the same way
they always did and are unaffected.

- **Schema**: added three nullable/defaulted columns to the existing
  `notifications` table via a safe, idempotent `ALTER TABLE ... ADD COLUMN`
  (same pattern already used in `fee_ledger.js`):
  - `title` VARCHAR(255) — optional headline, separate from the body
  - `category` VARCHAR(50) DEFAULT 'General'
  - `priority` VARCHAR(20) DEFAULT 'Normal'

  Rows inserted by `scheduler.js` before this change (title/category/priority
  never provided) are untouched and simply read back with the defaults.

- **`GET /api/panels/notifications`**: now accepts optional query params —
  `read` (`unread`/`read`), `category`, `priority`, `type`, `search`, `limit`
  (default 50, capped at 500). Called with no params, it behaves exactly as
  it did before this change.

- **`POST /api/panels/notifications`**: now accepts optional `title`,
  `category`, `priority` in the body alongside the existing `message`,
  `type`, `created_by`. All three fall back to sensible defaults if omitted.

- **`DELETE /api/panels/notifications/read`** — new endpoint, bulk-deletes
  every notification currently marked read. Registered *before*
  `DELETE /api/panels/notifications/:id` in the route file, since Express
  matches routes in registration order and the `:id` param route would
  otherwise swallow the literal `/read` path.

- `PATCH /:id/read`, `PATCH /read-all`, `DELETE /:id` — unchanged, reused
  as-is.

## Frontend

- Self-contained styling: all classes prefixed `ntf-`, defined in
  `Notification.css`. No dependency on other Communication sub-modules'
  CSS.
- Filters: read/unread/all tabs, category dropdown, priority dropdown, and
  free-text search — all sent as query params to the same `GET` endpoint.
- Compose modal creates a real row via `POST`; type/category/priority use
  the same dropdown component (`SearchableSelect`) as Mailbox.
- "Clear read" bulk-deletes every read notification after a confirm dialog
  — useful since this table can otherwise grow unbounded (scheduler.js
  writes to it daily).

## Known overlap worth knowing about

`index.js` currently mounts `panelsRouter` at `/api/panels` **twice** (once
in the "any authenticated user" block, once again lower down in the general
block). This was already true before this change and wasn't introduced by
it — Node's module caching means `ensureTables()` still only runs once, so
it's a harmless duplicate route registration, not a bug this page causes.
Worth a cleanup pass later, but out of scope here.
