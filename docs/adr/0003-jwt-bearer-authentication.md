---
status: accepted
date: 2026-12-05
---

# 0003 — Stateless JWT bearer authentication

## Context and Problem Statement

Users must sign in to list items and request loans. How should the SPA authenticate
to the API?

## Considered Options

1. Stateless JWT (HS256) in an `Authorization: Bearer` header
2. Server-side sessions with an httpOnly cookie
3. Third-party identity provider (OAuth / OIDC)

## Decision Outcome

Chosen option: **1. JWT bearer tokens** signed with `SECRET_KEY`, 24-hour expiry,
passwords hashed with bcrypt.

It needs no session store, works the same from curl, tests and a future mobile app,
and FastAPI's dependency system makes `CurrentUser` a one-liner per endpoint.

### Consequences

- Good, because the API stays stateless and horizontally scalable.
- Good, because the auth flow is easy to test end to end.
- Bad, because tokens can't be revoked before they expire (mitigated by a short-ish expiry).
- Bad, because the SPA stores the token in `localStorage`, which XSS could read.
  React's escaping and no `dangerouslySetInnerHTML` reduce the risk; moving to an
  httpOnly cookie is listed as a hardening step in ARCHITECTURE.md.

## More Information

Option 3 is a good fit once LendLoop serves many neighbourhoods; it would replace
`/auth/*` but keep the bearer-token contract.
