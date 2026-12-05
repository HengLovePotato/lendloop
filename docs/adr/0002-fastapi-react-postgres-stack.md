---
status: accepted
date: 2026-12-05
---

# 0002 — FastAPI + React + PostgreSQL stack

## Context and Problem Statement

LendLoop needs a JSON API with clear validation and docs, a responsive web UI that
works on phones, and a relational store for items, loans and reviews with real
integrity constraints. Which stack should we use?

## Decision Drivers

- Strong request validation and auto-generated API docs
- Relational data with foreign keys, check constraints and enums
- Fast feedback loop for a small team
- Easy to run locally with one command

## Considered Options

1. FastAPI + SQLAlchemy 2 + PostgreSQL, React (Vite) SPA
2. Next.js full-stack (API routes + Prisma)
3. Django + DRF, server-rendered templates

## Decision Outcome

Chosen option: **1. FastAPI + SQLAlchemy + PostgreSQL with a React SPA**.

FastAPI's Pydantic models give us validation and an OpenAPI 3.1 spec for free, which
doubles as the contract for the TypeScript client. SQLAlchemy 2's typed models plus
Alembic migrations map cleanly to PostgreSQL features we rely on (enums, `CHECK`
constraints, composite indexes). A separate SPA keeps the API reusable for a future
mobile app.

### Consequences

- Good, because the API is self-documenting and strictly validated.
- Good, because tests run against real PostgreSQL, matching production behaviour.
- Bad, because there are two languages and two toolchains to maintain.
- Bad, because TypeScript types are maintained by hand (see "More information").

## Pros and Cons of the Other Options

- **Next.js + Prisma:** one language and great DX, but couples UI and API deployment
  and Prisma's enum/constraint support needs raw SQL for some of our rules.
- **Django + DRF:** batteries included (admin!), but heavier for an API-first app and
  less natural for a rich client-side UI.

## More Information

A follow-up could generate the TypeScript types from `docs/openapi.yaml`
(e.g. `openapi-typescript`) to remove the hand-maintained `src/api/types.ts`.
