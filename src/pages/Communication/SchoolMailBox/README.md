# School MailBox

Internal, folder-based mail system (Inbox / Sent / Drafts / Trash) for
official institutional communication. Lives under
`src/pages/Communication/SchoolMailBox/`.

**Status: rebuilt from a static/hardcoded mock into a real, database-backed
feature** (previously `SchoolMailboxPage.jsx` at the Communication root
rendered 3 fixed mail objects from local state — no backend, no persistence).

| File | Route | Calls | DB table | Status |
|---|---|---|---|---|
| `SchoolMailBoxPage.jsx` | `/communication/mailbox` | `/api/mailbox/*` | `comm_mailbox` | Built |

## Backend

- Route file: `backend/routes/communication/mailbox.js`
- Mounted at `/api/mailbox` in `backend/index.js`, alongside `/api/announcements`
  and `/api/messages` — sits below the `requireRole('admin')` guard, so it's
  admin-only like the rest of Communication.
- One-time table setup: `node backend/migrate_mailbox.cjs` (creates
  `comm_mailbox` and seeds one welcome mail if the table is empty — same
  pattern as `migrate_messages.cjs` / `migrate_announcements.cjs`).

### Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET`  | `/api/mailbox?folder=inbox\|sent\|drafts\|trash&search=&starred=` | List mail in a folder |
| `GET`  | `/api/mailbox/:id` | Read one mail (auto marks read if you're the recipient) |
| `POST` | `/api/mailbox` | Send a mail, or save as draft (`is_draft: true`) |
| `PUT`  | `/api/mailbox/:id` | Edit/send an existing draft |
| `PUT`  | `/api/mailbox/:id/star` | Toggle starred |
| `PUT`  | `/api/mailbox/:id/read` | Mark read/unread |
| `PUT`  | `/api/mailbox/:id/restore` | Pull a mail out of Trash |
| `DELETE` | `/api/mailbox/:id` | Move to Trash (soft delete); purges for real once both sides have trashed it, or immediately for drafts |
| `POST` | `/api/mailbox/upload` | Upload a mail attachment (20MB limit) |
| `GET`  | `/api/mailbox/recipients` | Directory of students/teachers/classes/departments to compose to |

## Database

`comm_mailbox` — one row per mail. Folder membership isn't a stored column;
it's derived per request from who's asking:

- **Inbox**: `recipient_name = viewer AND is_draft = 0 AND deleted_by_recipient = 0`
- **Sent**: `sender_name = viewer AND is_draft = 0 AND deleted_by_sender = 0`
- **Drafts**: `sender_name = viewer AND is_draft = 1 AND deleted_by_sender = 0`
- **Trash**: deleted on the sender's or recipient's side (soft-delete flags)

Replies are linked via `parent_mail_id` (self-referencing, nullable) so a
thread can be reconstructed later without changing the schema.

## Known limitation — no per-user identity yet

There is currently no logged-in-user session wired into the Communication
module anywhere in this app — Announcements and Messages both hardcode the
sending operator as `"Admin"`, and this module follows that same convention
(see the `VIEWER` constant at the top of `mailbox.js`). Every mail is sent
and received as the single shared "Admin" mailbox rather than a real
per-teacher/per-staff inbox. The schema (`sender_id`, separate
`deleted_by_sender` / `deleted_by_recipient` flags) is already shaped to
support real per-user mailboxes — swapping `VIEWER` for the authenticated
user's identity is the only change needed once real auth sessions exist
for this module.

## Frontend notes

- Self-contained styling: all classes are prefixed `mb-` and defined in
  `SchoolMailBox.css`. This intentionally does *not* reuse the `.ann-*`
  classes from `Announcement.css` the way the current `MessagePage.jsx`
  does — that cross-module CSS dependency only works by accident (it
  relies on `Announcement.css` happening to already be loaded), and isn't
  repeated here.
- Compose modal handles both "new mail" and "reply" (pre-fills recipient +
  subject, sets `parent_mail_id`) and "continue editing a draft" (loads
  the draft's fields, `PUT`s back to the same row).
