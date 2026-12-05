# Architecture

This document explains how LendLoop is put together and why. It follows the
[C4 model](https://c4model.com/) for the structural views and links to the
[Architecture Decision Records](adr/) for the reasoning behind key choices.

- [1. Goals and constraints](#1-goals-and-constraints)
- [2. System context (C4 level 1)](#2-system-context-c4-level-1)
- [3. Containers (C4 level 2)](#3-containers-c4-level-2)
- [4. Backend components (C4 level 3)](#4-backend-components-c4-level-3)
- [5. Frontend structure](#5-frontend-structure)
- [6. Key flows](#6-key-flows)
- [7. Data flow](#7-data-flow)
- [8. Cross-cutting concerns](#8-cross-cutting-concerns)
- [9. Deployment](#9-deployment)
- [10. Known limitations and next steps](#10-known-limitations-and-next-steps)

## 1. Goals and constraints

| Goal | How it shows up |
| --- | --- |
| Make lending feel safe | Owners approve every request; loans move through an explicit state machine; reviews build trust. |
| Never double-book an item | Overlap checks on request **and** again on approval (a second request may have been approved in between). |
| Simple to run | One `docker compose up` brings up PostgreSQL, the API and the web app with demo data. |
| Easy to change | Thin HTTP routers, business rules in a service module, typed API contract shared via OpenAPI. |

Constraints: a small team (or one developer), low traffic per neighbourhood, and
no payments or deposits in v0.1.

## 2. System context (C4 level 1)

```mermaid
%% C4 Level 1 — System context
flowchart TB
    person["<b>Neighbour</b><br/>[Person]<br/>Lends and borrows everyday items"]
    system["<b>LendLoop</b><br/>[Software System]<br/>Item listings, loan requests,<br/>availability, reviews"]
    browser["<b>Web browser</b><br/>[Desktop or mobile]"]

    person -- "Uses" --> browser
    browser -- "HTTPS" --> system

    classDef personC fill:#0f766e,stroke:#134e4a,color:#fff
    classDef sys fill:#14b8a6,stroke:#0f766e,color:#fff
    classDef ext fill:#e7e5e4,stroke:#78716c,color:#1c1917
    class person personC
    class system sys
    class browser ext
```

<sub>Source: [`diagrams/c4-context.mmd`](diagrams/c4-context.mmd) · Rendered: [`diagrams/c4-context.svg`](diagrams/c4-context.svg)</sub>

Neighbours use LendLoop from a desktop or mobile browser. There are no external
systems in v0.1 (no email, maps or payments), which keeps the context small.

## 3. Containers (C4 level 2)

```mermaid
%% C4 Level 2 — Containers
flowchart LR
    user["<b>Neighbour</b><br/>[Person]"]

    subgraph LendLoop["LendLoop (docker compose)"]
        direction LR
        spa["<b>Web App</b><br/>[React 19, TypeScript, Vite,<br/>TanStack Query, Tailwind]<br/>UI in the browser"]
        nginx["<b>Web server</b><br/>[nginx]<br/>Serves static bundle,<br/>proxies /api"]
        api["<b>API</b><br/>[Python, FastAPI, SQLAlchemy 2]<br/>REST + JWT auth,<br/>loan state machine"]
        db[("<b>Database</b><br/>[PostgreSQL 16]<br/>users, items, loans,<br/>reviews")]
    end

    user -- "Uses (HTTPS)" --> spa
    spa -- "Loaded from" --> nginx
    spa -- "JSON / REST<br/>Bearer JWT" --> nginx
    nginx -- "/api/* (HTTP)" --> api
    api -- "SQL (psycopg 3)<br/>Alembic migrations" --> db

    classDef personC fill:#0f766e,stroke:#134e4a,color:#fff
    classDef cont fill:#ccfbf1,stroke:#0f766e,color:#134e4a
    classDef store fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
    class user personC
    class spa,nginx,api cont
    class db store
```

<sub>Source: [`diagrams/c4-container.mmd`](diagrams/c4-container.mmd) · Rendered: [`diagrams/c4-container.svg`](diagrams/c4-container.svg)</sub>

| Container | Technology | Responsibility |
| --- | --- | --- |
| Web App | React 19, TypeScript, Vite, TanStack Query, Tailwind CSS v4 | All UI. Talks to the API over JSON. Caches server state with TanStack Query. |
| Web server | nginx | Serves the built static files, proxies `/api/*` to the API so the browser sees one origin (no CORS in production). |
| API | Python 3.13, FastAPI, SQLAlchemy 2, Pydantic 2 | REST endpoints, validation, JWT auth, loan rules. Generates the OpenAPI spec. |
| Database | PostgreSQL 16 | Source of truth. Schema managed by Alembic migrations. |

## 4. Backend components (C4 level 3)

```
backend/app/
├── main.py            # FastAPI app, CORS, error mapping, router registration
├── config.py          # Settings from environment (pydantic-settings)
├── db.py              # Engine, session factory, declarative Base
├── models.py          # SQLAlchemy ORM models + enums
├── schemas.py         # Pydantic request/response models (the API contract)
├── security.py        # bcrypt hashing, JWT encode/decode
├── deps.py            # get_db, get_current_user dependencies
├── services/
│   └── loans.py       # Loan state machine + overlap rules (no HTTP here)
├── routers/           # Thin HTTP layer: auth, users, categories, items, loans, dashboard
└── seed.py            # Demo data
```

**Layering rule:** routers parse and authorize the request, then call into
`services/` for anything with business rules. Services raise `LoanError`, which
`main.py` maps to an HTTP status. This keeps the rules unit-testable without HTTP
(see `tests/test_loan_rules.py`) — see [ADR-0004](adr/0004-loan-state-machine-in-service-layer.md).

## 5. Frontend structure

```
frontend/src/
├── api/        # fetch wrapper (client.ts), TS types mirroring the API, TanStack Query hooks
├── auth/       # AuthContext (token + current user), RequireAuth route guard
├── components/ # Layout, ItemCard, LoanCard, StatusBadge, StarRating, …
├── pages/      # One component per route
└── lib/        # Date and label formatting helpers
```

| Route | Page | Auth |
| --- | --- | --- |
| `/` | Browse & search available items | Public |
| `/items/:id` | Item detail, booked dates, request form | Public (request needs login) |
| `/users/:id` | Profile, items, reviews; edit own profile | Public |
| `/login`, `/register` | Authentication | Public |
| `/dashboard` | Stats, incoming requests, current borrows, own items | Required |
| `/loans` | All loans as borrower or lender, with actions and reviews | Required |
| `/items/new`, `/items/:id/edit` | Create / edit an item | Required |

All server state lives in TanStack Query. Query keys are defined once in
`api/hooks.ts`, and each mutation invalidates exactly the queries it affects
(e.g. approving a loan refreshes loans, the dashboard and that item's availability).

## 6. Key flows

### Sign up / log in

```mermaid
sequenceDiagram
    autonumber
    actor U as Neighbour
    participant W as Web App (React)
    participant A as API (FastAPI)
    participant D as PostgreSQL

    U->>W: Fill sign-up form
    W->>A: POST /api/auth/register {email, password, name}
    A->>A: Validate (Pydantic)
    A->>D: SELECT user WHERE lower(email)=?
    alt email already used
        A-->>W: 409 Conflict
        W-->>U: "An account with this email already exists"
    else new email
        A->>A: bcrypt hash password
        A->>D: INSERT INTO users
        A-->>W: 201 {access_token}
        W->>W: Store token (localStorage)
        W->>A: GET /api/auth/me (Bearer token)
        A->>A: Verify JWT signature + expiry
        A->>D: SELECT user by id
        A-->>W: 200 {id, email, full_name, ...}
        W-->>U: Redirect to Dashboard
    end
```

<sub>Source: [`diagrams/sequence-auth.mmd`](diagrams/sequence-auth.mmd) · Rendered: [`diagrams/sequence-auth.svg`](diagrams/sequence-auth.svg)</sub>

### Borrowing an item end to end

```mermaid
sequenceDiagram
    autonumber
    actor B as Borrower
    actor L as Lender
    participant W as Web App
    participant A as API
    participant D as PostgreSQL

    B->>W: Pick dates on item page, add message
    W->>A: POST /api/loans {item_id, start_date, end_date}
    A->>D: Load item (owner, is_available, max_loan_days)
    A->>A: Rules: not own item, available, not in past, ≤ max days
    A->>D: Any approved/active loan overlapping dates?
    alt rule violated or overlap
        A-->>W: 400 / 409 {detail}
        W-->>B: Show reason
    else ok
        A->>D: INSERT loan (status=requested)
        A-->>W: 201 Loan
        W-->>B: "Request sent!"
    end

    L->>W: Open Dashboard → "Requests waiting for you"
    W->>A: GET /api/loans?role=lender&status=requested
    L->>W: Click Approve
    W->>A: POST /api/loans/{id}/approve
    A->>A: Actor is owner? status is requested?
    A->>D: Re-check overlap (race-safe), UPDATE status=approved
    A-->>W: 200 Loan (approved)

    Note over B,L: Hand-over in person
    L->>W: Mark as picked up
    W->>A: POST /api/loans/{id}/pickup → status=active
    Note over B,L: Item comes back
    L->>W: Confirm return
    W->>A: POST /api/loans/{id}/return → status=returned
    B->>W: Leave 5★ review
    W->>A: POST /api/loans/{id}/reviews
    A->>D: INSERT review (unique per loan+reviewer)
```

<sub>Source: [`diagrams/sequence-borrow.mmd`](diagrams/sequence-borrow.mmd) · Rendered: [`diagrams/sequence-borrow.svg`](diagrams/sequence-borrow.svg)</sub>

### Loan lifecycle

```mermaid
stateDiagram-v2
    [*] --> requested: borrower requests dates
    requested --> approved: owner approves<br/>(no overlap)
    requested --> declined: owner declines
    requested --> cancelled: borrower cancels
    approved --> active: owner marks picked up
    approved --> cancelled: either party cancels
    active --> returned: owner confirms return
    returned --> [*]
    declined --> [*]
    cancelled --> [*]

    note right of active
        Overdue when today > end_date
        (computed, not stored)
    end note
    note right of returned
        Each party may leave
        one review (1–5★)
    end note
```

<sub>Source: [`diagrams/loan-state.mmd`](diagrams/loan-state.mmd) · Rendered: [`diagrams/loan-state.svg`](diagrams/loan-state.svg)</sub>

| Action | Allowed from | Who |
| --- | --- | --- |
| `approve` | requested | owner (re-checks overlap) |
| `decline` | requested | owner |
| `pickup` | approved | owner |
| `return` | active | owner |
| `cancel` | requested | borrower |
| `cancel` | approved | owner or borrower |

## 7. Data flow

Level 0 (context):

```mermaid
%% Data Flow Diagram — Level 0 (context diagram)
flowchart LR
    L["👤 Lender<br/>(neighbour who owns items)"]
    B["👤 Borrower<br/>(neighbour who needs an item)"]
    V["👤 Visitor<br/>(not signed in)"]
    S(("0<br/>LendLoop<br/>System"))

    V -- "search terms, category filter" --> S
    S -- "item listings, profiles, reviews" --> V
    L -- "credentials, item details,<br/>approve / decline / pickup / return" --> S
    S -- "loan requests, dashboard stats,<br/>overdue alerts" --> L
    B -- "credentials, loan request<br/>(dates, message), reviews" --> S
    S -- "request status, availability,<br/>loan history" --> B

    classDef ext fill:#fef3c7,stroke:#b45309,color:#1c1917
    classDef proc fill:#ccfbf1,stroke:#0f766e,color:#134e4a
    class L,B,V ext
    class S proc
```

<sub>Source: [`diagrams/dfd-level0.mmd`](diagrams/dfd-level0.mmd) · Rendered: [`diagrams/dfd-level0.svg`](diagrams/dfd-level0.svg)</sub>

Level 1:

```mermaid
%% Data Flow Diagram — Level 1
flowchart TB
    U["👤 Neighbour (lender / borrower)"]

    subgraph Processes[" "]
        direction LR
        P1(("1.0<br/>Authenticate"))
        P2(("2.0<br/>Manage<br/>items"))
        P3(("3.0<br/>Search &<br/>profiles"))
        P4(("4.0<br/>Loan<br/>lifecycle"))
        P5(("5.0<br/>Record<br/>reviews"))
        P6(("6.0<br/>Dashboard<br/>stats"))
    end

    subgraph Stores[" "]
        direction LR
        D1[("D1 Users")]
        D2[("D2 Categories")]
        D3[("D3 Items")]
        D4[("D4 Loans")]
        D5[("D5 Reviews")]
    end

    U -- "credentials" --> P1
    P1 -- "JWT" --> U
    U -- "item details" --> P2
    U -- "query, filters" --> P3
    P3 -- "results, profiles" --> U
    U -- "request / approve / pickup /<br/>return / cancel" --> P4
    P4 -- "loan status" --> U
    U -- "rating, comment" --> P5
    P6 -- "stats" --> U

    P1 <-- "user, hash" --> D1
    D2 -- "valid categories" --> P2
    P2 -- "item" --> D3
    D4 -- "open loans" --> P2
    D3 -- "items" --> P3
    D5 -- "ratings" --> P3
    D3 -- "owner, max days" --> P4
    P4 <-- "overlap check, status" --> D4
    D4 -- "returned loan" --> P5
    P5 -- "review" --> D5
    D4 -- "counts" --> P6

    classDef ext fill:#fef3c7,stroke:#b45309,color:#1c1917
    classDef proc fill:#ccfbf1,stroke:#0f766e,color:#134e4a
    classDef store fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
    classDef group fill:none,stroke:none
    class U ext
    class P1,P2,P3,P4,P5,P6 proc
    class D1,D2,D3,D4,D5 store
    class Processes,Stores group
```

<sub>Source: [`diagrams/dfd-level1.mmd`](diagrams/dfd-level1.mmd) · Rendered: [`diagrams/dfd-level1.svg`](diagrams/dfd-level1.svg)</sub>

## 8. Cross-cutting concerns

- **Authentication:** stateless JWT (HS256) bearer tokens, 24 h expiry, bcrypt password
  hashes. See [ADR-0003](adr/0003-jwt-bearer-authentication.md).
- **Authorization:** checked per request. Loans are visible only to the borrower and the
  item owner; strangers get `404` (not `403`) so loan IDs can't be probed.
- **Validation:** Pydantic schemas validate every input (lengths, ranges, email format,
  date order). Database `CHECK` constraints back up the important ones.
- **Errors:** a consistent `{"detail": "..."}` body. Validation errors use FastAPI's list
  format; the web client flattens both into one readable message.
- **Data integrity:** foreign keys with explicit `ON DELETE` behaviour, unique
  constraints (one review per loan per reviewer), indexes on hot lookups.
- **Accessibility:** semantic HTML, labelled form controls, native radio inputs for the
  star rating, visible focus rings, `aria-pressed`/`aria-selected` on toggles.
- **Testing:** pytest against a real PostgreSQL database (no SQLite stand-in), Vitest +
  Testing Library on the frontend, CI on every push.

## 9. Deployment

```mermaid
%% Deployment — local / single host via docker compose
flowchart TB
    subgraph Host["Docker host"]
        direction TB
        web["web container<br/>nginx:1.27-alpine<br/>:80 → host :8080"]
        api["api container<br/>python:3.13-slim + uvicorn<br/>:8000<br/>entrypoint: alembic upgrade head → seed → serve"]
        db["db container<br/>postgres:16-alpine<br/>:5432"]
        vol[("volume: db-data")]
    end
    browser["Browser"] -- "http://localhost:8080" --> web
    web -- "proxy /api" --> api
    api -- "postgresql+psycopg" --> db
    db --- vol

    gh["GitHub Actions CI"] -. "lint · migrate · test · build images" .-> Host

    classDef c fill:#ccfbf1,stroke:#0f766e,color:#134e4a
    classDef s fill:#e0e7ff,stroke:#4338ca,color:#1e1b4b
    class web,api,db c
    class vol s
```

<sub>Source: [`diagrams/deployment.mmd`](diagrams/deployment.mmd) · Rendered: [`diagrams/deployment.svg`](diagrams/deployment.svg)</sub>

The API container runs `alembic upgrade head` before starting, so the schema is
always current. `SEED_DEMO=true` loads demo data the first time.

For a real deployment: put a managed PostgreSQL behind the API, set a strong
`SECRET_KEY`, serve over HTTPS, and run the two images on any container platform
(Fly.io, Render, ECS, Kubernetes, …).

## 10. Known limitations and next steps

- No notifications yet — users must check the dashboard. Email/push is the top roadmap item.
- No photo uploads; items show their category icon.
- Tokens live in `localStorage` (simple, but readable by XSS). An httpOnly cookie
  session would be the next hardening step.
- No rate limiting on login.
- Distances are by neighbourhood name, not geolocation.
