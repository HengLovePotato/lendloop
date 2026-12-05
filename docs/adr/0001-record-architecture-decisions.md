---
status: accepted
date: 2026-12-05
---

# 0001 — Record architecture decisions

## Context and Problem Statement

Decisions about structure, libraries and trade-offs get lost in chat threads and
commit messages. New contributors can't tell whether a choice was deliberate.

## Decision Outcome

Chosen option: **keep lightweight ADRs in `docs/adr/` using the MADR template**,
because they live next to the code, are reviewed in pull requests and are cheap to write.

### Consequences

- Good, because the "why" survives alongside the "what".
- Bad, because it adds a small amount of process to significant changes.
