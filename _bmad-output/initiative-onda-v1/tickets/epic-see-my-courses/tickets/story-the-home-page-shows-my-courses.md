---
id: 3
type: story
title: "The home page shows my courses"
parent: epic-see-my-courses
covers: [E13-REQ-20, E13-REQ-21, E13-REQ-22, E13-REQ-23]
okrs: [OKR-1]
context:
  - docs/features/my-ocean.md
  - docs/features/courses.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [1]
refined: true
hitl: false
risk: medium
---

# The home page shows my courses

## Description

The course row of the home page holds only the learner's courses, each with its cover.

## Requirements

- **E13-REQ-20 — My courses:** The row shall show the courses the member was added to and the courses with progress in one of their lessons, and leave out a finished course.
- **E13-REQ-21 — Order:** Last learned first. Courses not started follow, newest addition first.
- **E13-REQ-22 — Cover:** A card shall show the course cover, or the theme artwork when there is none.
- **E13-REQ-23 — Empty:** With no course of their own, the row shall be absent.

## Invariants & Boundaries

- The row adds no record. It reads progress and course members.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E13-REQ-20, 21 | Added course, started course, finished course, untouched open course | Added and started shown in order; the others absent | Unit on the selection, browser on the row |
| E13-REQ-22 | A course with a cover and one without | Cover image; theme artwork | Browser |

## Notes

- Docs sync: `my-ocean.md` home page, Courses block.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md
