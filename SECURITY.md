# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.1.x | ✅ |

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Instead, use
GitHub's **"Report a vulnerability"** button (Security → Advisories) on this repository.

Include steps to reproduce, the impact you think it has, and any suggested fix.
You can expect an acknowledgement within a few days and a status update once the
issue has been triaged.

## Security notes for deployers

- Set a long random `SECRET_KEY` (e.g. `python -c "import secrets; print(secrets.token_urlsafe(48))"`).
  The default is for local development only.
- Serve the app over HTTPS only.
- Disable `SEED_DEMO` in production — demo accounts share a public password.
- Restrict `CORS_ORIGINS` to your real web origin.
- Known limitations (tracked for future releases): tokens are stored in `localStorage`,
  tokens can't be revoked before expiry, and login has no rate limiting.
