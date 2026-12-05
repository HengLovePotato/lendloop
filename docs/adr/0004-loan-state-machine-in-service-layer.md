---
status: accepted
date: 2026-12-05
---

# 0004 — Loan state machine in a service layer

## Context and Problem Statement

Loans have six statuses and rules about who may move them where, plus date and
overlap checks. Putting these rules inside route handlers would scatter them and
make them hard to test. Where should they live?

## Considered Options

1. Rules inside each FastAPI route
2. A `services/loans.py` module with an explicit transition table
3. A state-machine library (e.g. `transitions`)

## Decision Outcome

Chosen option: **2. A plain service module with a declarative `TRANSITIONS` table**
(`action → allowed source statuses, target status, actor`).

Routes stay thin (parse, load, call service). The service raises `LoanError(detail,
status_code)`, which a single exception handler maps to HTTP. The rules are unit-tested
directly against the database without HTTP.

### Consequences

- Good, because all lifecycle rules are readable in one place and mirror the state diagram.
- Good, because adding a transition (e.g. `extend`) is one table row plus its side effects.
- Bad, because the service depends on SQLAlchemy sessions (acceptable at this size).

## Pros and Cons of the Other Options

- **Rules in routes:** fewer files, but duplicated permission checks and HTTP-coupled tests.
- **Library:** more features (callbacks, diagrams) than we need; another dependency
  for ~40 lines of logic.
