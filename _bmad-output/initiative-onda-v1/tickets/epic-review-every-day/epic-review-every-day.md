---
type: epic
title: Review every day
parent: initiative-onda-v1
covers: [CAP-10, E09]
okrs: [OKR-5, OKR-1, OKR-4]
invariants: [INV-1, INV-6, INV-8]
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - docs/features/daily-review.md
  - docs/workflows/review-daily.md
  - docs/research/01-learning-science/ls3/findings.md
  - docs/research/01-learning-science/ls4/findings.md
  - docs/research/04-ai-in-education/aie5/findings.md
refined: true
risk: medium
---

# Review every day

## Description

Each day a learner gets a short review of the questions and flashcards of lessons they finished, scheduled for them by FSRS from their own ratings.

## Outcome

A learner with no new lesson still has a reason to open Onda each day, and keeps what earlier lessons taught.

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.
- **INV-8 — Answer scoring:** The server shall score submitted answers.

## Done when

- The PRD check for this epic passes: see the PRD Epic map.

## Boundaries

- Non-goal: reminders, a count of waiting items, rewards for review beyond the daily star, the streak and one star for a finished review.
- Non-goal: a screen where an admin writes flashcards. Until lesson creation (E02) has its form, flashcards come from the seed and from Studio.
- Non-goal: settings a learner or an organization changes on the schedule.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- feature — docs/features/daily-review.md
- workflow — docs/workflows/review-daily.md
