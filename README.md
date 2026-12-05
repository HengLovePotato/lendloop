<div align="center">

<img src="frontend/public/favicon.svg" alt="LendLoop logo" width="72" />

# LendLoop

**Borrow it from a neighbour.** A full-stack lending library for tools and everyday things.

[![CI](https://github.com/YOUR-USERNAME/lendloop/actions/workflows/ci.yml/badge.svg)](https://github.com/YOUR-USERNAME/lendloop/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](LICENSE)
![Python](https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)

<img src="docs/screenshots/browse.png" alt="LendLoop browse page" width="860" />

</div>

## Why

Most households own drills, ladders, tents, projectors and party tables that sit idle for
most of the year, while the people next door buy their own. LendLoop lets a neighbourhood share them: list what you own,
request what you need for specific dates, and build trust through reviews.

## Features

- 🔍 **Browse & search** available items by keyword and category, with pagination
- 📦 **List items** with condition, a maximum loan length and a pause switch
- 📅 **Date-based requests** with a booked-dates view and **double-booking prevention**
  (checked on request *and* on approval)
- 🔁 **Clear loan lifecycle**: requested → approved → picked up → returned (or declined / cancelled)
- ⏰ **Overdue detection** surfaced on both parties' dashboards
- ⭐ **Two-way reviews** after each return, rolled up into profile ratings
- 📊 **Personal dashboard**: what you've lent, what you're borrowing, what needs your attention
- 🔐 **JWT auth** with bcrypt password hashing; loans are private to the two people involved
- 📱 **Responsive, accessible UI**: labelled forms, keyboard-friendly controls, mobile nav

## Screenshots

| Dashboard | Item detail |
| --- | --- |
| <img src="docs/screenshots/dashboard.png" alt="Dashboard with stats and pending requests" /> | <img src="docs/screenshots/item-detail.png" alt="Item detail page" /> |
| **Loans (lending view)** | **List an item** |
| <img src="docs/screenshots/loans.png" alt="Loans page" /> | <img src="docs/screenshots/new-item.png" alt="New item form" /> |

<p align="center"><img src="docs/screenshots/mobile-browse.png" alt="Mobile view" width="260" /></p>

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, React Router 7, TanStack Query 5, Tailwind CSS 4 |
| Backend | Python 3.13, FastAPI, Pydantic 2, SQLAlchemy 2, Alembic |
| Database | PostgreSQL 16 |
| Auth | JWT (PyJWT) bearer tokens, bcrypt |
| Testing | pytest + httpx (real PostgreSQL), Vitest + Testing Library, Playwright (screenshots) |
| Tooling | Ruff, oxlint, Prettier, Docker Compose, GitHub Actions, Dependabot |

## Architecture

```mermaid
flowchart LR
    user["Neighbour<br/>(browser)"] --> web["React SPA<br/>served by nginx"]
    web -- "/api (JSON, Bearer JWT)" --> api["FastAPI<br/>routers → services"]
    api -- "SQLAlchemy 2" --> db[("PostgreSQL 16")]
```

Business rules (the loan state machine and overlap checks) live in
`backend/app/services/loans.py`, separate from HTTP routing. Read more:

- [Architecture (C4, sequences, state machine, DFD)](docs/ARCHITECTURE.md)
- [Database design & ERD](docs/DATABASE.md)
- [API reference](docs/API.md) · [OpenAPI spec](docs/openapi.yaml)
- [Architecture Decision Records](docs/adr/)

## Quick start

### With Docker (recommended)

```bash
git clone https://github.com/YOUR-USERNAME/lendloop.git
cd lendloop
docker compose up --build
```

Open **http://localhost:8080** and log in with a demo account:

| Email | Password |
| --- | --- |
| `aisha@example.com` | `lendloop123` |
| `daniel@example.com` | `lendloop123` |

(All six demo users share the same password. API docs: http://localhost:8080/api/docs)

### Without Docker

Prerequisites: Python 3.11+, Node 22+, PostgreSQL 16.

```bash
# 1. Database
createuser -P lendloop             # password: lendloop
createdb -O lendloop lendloop

# 2. API (terminal 1)
cd backend
python -m venv .venv && source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload       # http://localhost:8000/api/docs

# 3. Web app (terminal 2)
cd frontend
npm install
npm run dev                         # http://localhost:5173
```

## Configuration

Backend settings are read from environment variables (or `backend/.env`):

| Variable | Default | Description |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql+psycopg://lendloop:lendloop@localhost:5432/lendloop` | SQLAlchemy connection URL |
| `SECRET_KEY` | dev-only value | Signs JWTs. **Set a long random value in production.** |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | Token lifetime |
| `CORS_ORIGINS` | `http://localhost:5173,http://localhost:8080` | Comma-separated allowed origins |
| `SEED_DEMO` | `true` (Docker only) | Load demo data on container start |
| `TEST_DATABASE_URL` | `…/lendloop_test` | Database used by `pytest` |

Frontend: `VITE_API_URL` (default `/api`) and `VITE_API_PROXY` (dev proxy target, default `http://localhost:8000`).

## Scripts

| Where | Command | What it does |
| --- | --- | --- |
| backend | `uvicorn app.main:app --reload` | Run the API with auto-reload |
| backend | `alembic upgrade head` | Apply migrations |
| backend | `python -m app.seed [--reset]` | Load demo data (`--reset` wipes first) |
| backend | `pytest --cov` | Tests with coverage |
| backend | `ruff check . && ruff format .` | Lint and format |
| backend | `python -m scripts.export_openapi` | Regenerate `docs/openapi.yaml` |
| frontend | `npm run dev` / `build` / `preview` | Dev server, production build, preview |
| frontend | `npm test` | Vitest unit and component tests |
| frontend | `npm run lint` / `format` / `typecheck` | oxlint, Prettier, `tsc` |
| root | `python scripts/screenshots.py` | Re-capture README screenshots (app must be running) |

## Project structure

```
lendloop/
├── backend/
│   ├── app/
│   │   ├── routers/          # auth, users, categories, items, loans, dashboard
│   │   ├── services/loans.py # loan state machine & booking rules
│   │   ├── models.py         # SQLAlchemy models
│   │   ├── schemas.py        # Pydantic API contract
│   │   ├── security.py       # bcrypt + JWT
│   │   └── seed.py           # demo data
│   ├── alembic/              # migrations
│   ├── tests/                # pytest (unit + API integration)
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/              # fetch client, types, TanStack Query hooks
│   │   ├── auth/             # AuthContext, RequireAuth
│   │   ├── components/       # Layout, ItemCard, LoanCard, StarRating, …
│   │   ├── pages/            # one component per route
│   │   └── __tests__/        # Vitest + Testing Library
│   ├── nginx.conf
│   └── Dockerfile
├── docs/                     # architecture, database, API, ADRs, diagrams, screenshots
├── scripts/screenshots.py
├── docker-compose.yml
└── .github/workflows/ci.yml
```

## Testing

```bash
cd backend && pytest --cov     # 35 tests, ~99% coverage, against real PostgreSQL
cd frontend && npm test        # 18 unit/component tests
```

The backend suite covers the full loan lifecycle, permission checks (owner vs borrower vs
stranger), double-booking races, validation errors and review rules. CI also applies and
rolls back every migration and builds both Docker images.

## Deployment

The two images (`backend/`, `frontend/`) run on any container platform. For production:

1. Provision PostgreSQL and set `DATABASE_URL`.
2. Set a strong `SECRET_KEY`, set `SEED_DEMO=false`, restrict `CORS_ORIGINS`.
3. Serve over HTTPS. The API container runs `alembic upgrade head` on start.

See [SECURITY.md](SECURITY.md) for hardening notes.

## Roadmap

- [ ] Email / push notifications for requests, approvals and due dates
- [ ] Item photos (S3-compatible storage)
- [ ] Loan extensions and in-app messaging
- [ ] Map view and distance-based search
- [ ] PostgreSQL exclusion constraint for bulletproof double-booking prevention
- [ ] httpOnly cookie sessions and login rate limiting
- [ ] Generate TypeScript types from the OpenAPI spec
- [ ] React Native companion app reusing the API

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[Code of Conduct](CODE_OF_CONDUCT.md). Changes are tracked in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
