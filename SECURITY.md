# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in Medhavan ERP, please report it
responsibly by emailing the maintainers directly. **Do not** create a public
GitHub issue for security problems.

## Credentials & Secrets

- **Never** commit `.env`, API keys, or database credentials to this repository.
- Use `backend/.env.example` as a template; copy it to `backend/.env` locally.
- Rotate `JWT_SECRET` and `COMM_ENCRYPTION_KEY` immediately if you suspect
  they have been exposed.

## Known Security Hardening Items

See the internal codebase audit report for a full list of security findings
and their remediation status.
