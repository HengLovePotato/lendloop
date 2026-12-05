# Changelog

All notable changes to this project are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-05

### Added

- Account registration and login with bcrypt-hashed passwords and JWT bearer tokens.
- Item listings with categories, condition, maximum loan length and an availability switch.
- Search, category filter and pagination on the browse page.
- Loan workflow: request → approve/decline → pickup → return, plus cancellation,
  with double-booking prevention on request and on approval.
- Booked-dates view on each item.
- Two-way reviews after a loan is returned, and profile ratings.
- Personal dashboard with lending/borrowing counts and overdue alerts.
- Seed script with a demo neighbourhood (6 users, 17 items, loans in every state).
- Docker Compose stack (PostgreSQL, FastAPI, nginx-served React app).
- GitHub Actions CI: lint, typecheck, migrations round-trip, tests, Docker build.
- Documentation: architecture (C4), database design (ERD), data flow diagrams,
  sequence and state diagrams, API reference, OpenAPI spec and ADRs.

[Unreleased]: https://github.com/YOUR-USERNAME/lendloop/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/YOUR-USERNAME/lendloop/releases/tag/v0.1.0
