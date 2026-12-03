# Contributing to Medhavan ERP

## Branch Strategy

| Branch | Purpose | Deploys to |
|--------|---------|------------|
| `main` | Stable baseline — only receives tested, reviewed merges | Production |
| `dev` | Active development — all fixes and features land here first | Staging |

### Workflow

1. Always work on `dev` (or a feature branch off `dev`)
2. Commit early and often with clear messages
3. When `dev` is stable and tested, merge into `main`

## Commit Message Convention

Use clear, imperative-mood messages:

```
fix(fees): correct Zod validation to use err.issues instead of err.errors
feat(transport): add vehicle expense tracking page
refactor(auth): extract token refresh into shared utility
chore(deps): update React to 19.1
docs(readme): update local setup instructions
```

**Prefixes:** `fix`, `feat`, `refactor`, `chore`, `docs`, `test`, `perf`, `security`

**Scope** (optional): the module affected — `fees`, `exams`, `auth`, `mobile`, `transport`, etc.

## Code Style

- **Backend:** JavaScript (ES2020+), 2-space indent, LF line endings
- **Frontend:** TypeScript/JSX (React 19), 2-space indent
- **SQL:** 4-space indent, uppercase keywords
- An `.editorconfig` file is included — most editors pick it up automatically

## Database Migrations

- Numbered sequentially: `0044_description.sql`, `0045_...`
- Never modify an existing migration that has been run on any environment
- See `database/migrations/README.md` for the naming scheme
