# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in **Medhavan Academic ERP**, please report it responsibly by contacting the maintainers directly. **Do not** open a public GitHub issue for security vulnerabilities or credential exposures.

## Credentials & Secrets Management

- **Never** commit `.env`, `backend/.env`, signing keystores (`*.keystore`, `*.jks`), `key.properties`, API keys, or database dumps to version control.
- Copy [`.env.example`](.env.example) to `.env` and [`backend/.env.example`](backend/.env.example) to `backend/.env` for local development.
- Generate cryptographically strong secrets (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) for `JWT_SECRET` and `COMM_ENCRYPTION_KEY`.
- Rotate `JWT_SECRET`, `COMM_ENCRYPTION_KEY`, and database/SMTP credentials immediately if exposure is suspected.

## Application Security Practices

- **Authentication & Authorization:** JWT-signed sessions verified via `backend/utils/authMiddleware.js` and role-based access guards (`backend/middleware/authorize.js`, `backend/utils/requireRole.js`).
- **Input Validation:** Request payloads and query parameters validated with Zod (`backend/middleware/validate.js`).
- **SQL Injection Prevention:** Parameterized `mysql2` queries throughout route handlers and services.
- **Transport & Headers:** `helmet`, `cors`, and `express-rate-limit` configured in `backend/index.js`; stored SMTP/SMS credentials encrypted with AES-256 (`backend/utils/commCrypto.js`).
