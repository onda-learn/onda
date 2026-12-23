---
id: 2
type: story
title: "A lesson follows the audience of its courses"
parent: epic-see-my-courses
covers: [E13-REQ-10, E13-REQ-11, E13-REQ-12]
okrs: [OKR-1]
context:
  - docs/adr/0040-course-gate.md
  - docs/data-models/public/lessons.md
  - docs/features/daily-review.md
  - docs/features/companion.md
  - docs/features/courses.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [1]
refined: true
hitl: false
risk: high
---

# A lesson follows the audience of its courses

## Description

A lesson is open to a member when it is in no course or when one of its courses is open to them.

## Requirements

- **E13-REQ-10 — Gate:** A member shall read a shared or published lesson, and each of its parts, only when it passes the course gate of `lessons.md`. The author and an admin always read it.
- **E13-REQ-11 — Readers:** The Lessons tab, a lesson link, the keep-learning card, the lesson summary, the daily review and the companion's tools and search shall show nothing of a lesson that fails the gate.
- **E13-REQ-12 — Records:** Progress, attempts, stars, reef pieces and review rows of a gated lesson shall stay, and count again when access returns.

## Invariants & Boundaries

- A lesson in no course stays open to every member.
- A learning record that names an unreadable lesson breaks no screen.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E13-REQ-10 | A lesson in two courses, one open; then none open; a draft invited course; an unpublished course | Read; hidden; hidden; hidden | Integration |
| E13-REQ-11 | Daily review and companion search as a member who fails the gate | No item, no passage | Integration |
| E13-REQ-11 | Open the lesson link as that member | The no-longer-available state | Browser |
| E13-REQ-12 | Unpublish, then publish again | Stars and done stops unchanged | Integration |

## Notes

- Docs sync: `lessons.md` gate section Built; `daily-review.md` if wording changes.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md
