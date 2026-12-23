---
id: 4
type: story
title: "A learner explores courses"
parent: epic-see-my-courses
covers: [E13-REQ-30, E13-REQ-31, E13-REQ-32, E13-REQ-33, E13-REQ-34]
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

# A learner explores courses

## Description

A new Explore tab lists every course the learner can read. The Lessons tab becomes one searchable list of lessons.

## Requirements

- **E13-REQ-30 — Explore:** A screen shall list every course the member can read as cover cards with title and state: not started, "N of M stops done" or finished. A card opens the course map.
- **E13-REQ-31 — Course search:** A search by title shall narrow the cards.
- **E13-REQ-32 — Bar:** The bottom bar and the rail shall hold Home, Explore, Lessons and Review.
- **E13-REQ-33 — Lessons tab:** It shall list every lesson the member can read, with its state, and name each course that holds it and that the member can read. A course name opens its map.
- **E13-REQ-34 — Lesson search:** A search by title shall narrow the lessons.

## Invariants & Boundaries

- Search filters what the page already holds. No new index.
- Short labels and the narrow type scale of the design system.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E13-REQ-30, 31 | Three readable courses in three states, one unreadable | Three cards with states; the search narrows them | Browser |
| E13-REQ-33, 34 | A lesson in two courses, a lesson in none | Both course names link to maps; the search narrows the list | Browser |
| E13-REQ-32 | Phone and 761 px | Four items in order, Explore marked on its screen | Browser |

## Notes

- Docs sync: `courses.md` What members see; `my-ocean.md` bottom bar and wide screens.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md
