---
type: epic
title: Keep one companion
parent: initiative-onda-v1
covers: [CAP-11, E10]
okrs: [OKR-3, OKR-7, OKR-1]
invariants: [INV-1, INV-5, INV-7]
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - docs/features/companion.md
  - docs/workflows/meet-may.md
  - docs/workflows/manage-may-memory.md
  - docs/adr/0027-companion-memory.md
refined: true
risk: high
---

# Keep one companion

## Description

Mây becomes one companion that lasts. It reads the learner's own path, keeps short memories and a dated journal about the learner, and tidies them after each conversation. Outside a lesson the learner has one conversation with Mây, and Mây gets to know a new learner on their first visit.

## Outcome

A learner who returns talks to the Mây they already know, and never explains themselves twice.

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-5 — Private conversations:** Onda shall keep each member's companion conversations private from other members, including managers.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: a list of conversations, a "new chat" control, or a search over past messages.
- Non-goal: a notification, an email or any message from Mây while the learner is away.
- Non-goal: memory about anything but the learner's work, goals and learning. Mây is a study companion.
- Non-goal: several companions, or a companion the learner names or draws.
- Non-goal: a change to Mây's voice or to the conversation of a lesson.
- The numbers in the stories are starting values. Tune them with Mây's eval set.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- feature — docs/features/companion.md
- workflows — docs/workflows/meet-may.md, docs/workflows/manage-may-memory.md
- decision — docs/adr/0027-companion-memory.md
