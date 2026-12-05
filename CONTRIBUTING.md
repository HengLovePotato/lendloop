# Contributing to LendLoop

Thanks for helping! This guide gets you from clone to pull request.

## Development setup

You need **Python 3.11+**, **Node 22+** and **PostgreSQL 16** (or Docker).

```bash
# Database (or use: docker compose up db)
createuser -P lendloop          # password: lendloop
createdb -O lendloop lendloop
createdb -O lendloop lendloop_test

# Backend
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload    # http://localhost:8000/api/docs

# Frontend (new terminal)
cd frontend
npm install
npm run dev                      # http://localhost:5173 (proxies /api to :8000)
```

## Before you open a pull request

```bash
# backend/
ruff check . && ruff format --check .
pytest

# frontend/
npm run lint && npm run format:check && npm run typecheck && npm test
```

CI runs the same checks, plus a migration up/down round-trip and a Docker build.

## Conventions

- **Branches:** `feat/short-name`, `fix/short-name`, `docs/short-name`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/) —
  `feat(api): add loan extension endpoint`, `fix(web): keep filters on pagination`.
  Types we use: `feat`, `fix`, `docs`, `test`, `refactor`, `build`, `ci`, `chore`.
- **Schema changes:** edit `backend/app/models.py`, then
  `alembic revision --autogenerate -m "describe change"` and review the generated file.
  Make sure `downgrade()` works.
- **Business rules** go in `backend/app/services/`, not in routers. Add a unit test in
  `tests/test_loan_rules.py`-style plus an API test.
- **API changes:** update `frontend/src/api/types.ts`, regenerate `docs/openapi.yaml`
  (`python -m scripts.export_openapi`) and update `docs/API.md`.
- **Big decisions:** add an ADR in `docs/adr/`.
- **Changelog:** add a line under `## [Unreleased]` in `CHANGELOG.md`.

## Reporting bugs and ideas

Use the issue templates. For security issues, see [SECURITY.md](SECURITY.md) instead.

By participating you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).
