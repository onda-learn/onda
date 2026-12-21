---
id: 1
type: story
title: "Members see their place on a course map"
parent: epic-find-place-in-course
covers: [E05-REQ-01, E05-REQ-02, E05-REQ-03, E05-REQ-04, E05-REQ-05]
okrs: [OKR-1]
invariants: [INV-2, INV-10]
context:
  - docs/features/courses.md
  - docs/features/learning-progress.md
  - docs/data-models/public/courses.md
  - .agents/skills/onda-design-system/references/patterns.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: ["1.1"]
refined: true
hitl: false
risk: medium
---

# Members see their place on a course map

## Description

A member opens a published course as a themed map. Each lesson is one stop on a path, each lecture is a landmark, and a marker stands on the member's current stop. One action continues from there. Courses are still arranged in Supabase Studio.

## Requirements

- **E05-REQ-01.1 — Map:** WHEN a member opens a published course, Onda shall show its lectures as landmarks in order and each published lesson as one stop on the path, in course order.
- **E05-REQ-01.2 — Hidden parts:** The map shall hide a draft lesson and a lecture with no published lesson, as the lesson list does.
- **E05-REQ-01.3 — Entry:** The lesson list shall show each course with the member's count of completed stops and a link to its map.
- **E05-REQ-02.1 — Stop done:** A stop is done WHEN the member has completed every activity of its lesson, wherever they took the lesson.
- **E05-REQ-02.2 — Current stop:** The marker shall stand on the first stop in course order that is not done. It moves after each completed lesson, also inside one lecture.
- **E05-REQ-02.3 — Lecture done:** A landmark shall show as completed WHEN every stop of its lecture is done, as current WHEN it holds the current stop, and as upcoming otherwise.
- **E05-REQ-02.4 — Course done:** WHEN every stop is done, the map shall show a completed state with no marker action that implies more work.
- **E05-REQ-03.1 — Continue:** The map shall name the current lesson, give its position ("Stop 3 of 7") and offer one continue action that opens it at the member's resume point.
- **E05-REQ-03.2 — No lock:** A member shall be able to open any stop, done or not (INV-2). No enrollment exists.
- **E05-REQ-04.1 — Theme:** Each course shall have a theme: `islands`, `mountains` or `space`. The theme changes artwork only. Order and progress stay the same across themes.
- **E05-REQ-04.2 — Artwork:** The map shall use the landmarks and the marker of `assets/onda/journey/<theme>/`, reusing landmarks when a course has more lectures than the theme has artwork.
- **E05-REQ-05.1 — Linear order:** Reading and keyboard order shall follow course order. Each stop shall state its lesson title and its state in text, not by color alone.
- **E05-REQ-05.2 — Phone:** On a phone the map shall scroll to the current stop on open. With reduced motion the marker updates without animation.
- **E05-REQ-05.3 — Access:** IF the course is a draft, deleted or unknown, THEN Onda shall show the not-found state.

## Invariants & Boundaries

- Must not change: lessons, placements or learning records (INV-10). Progress is derived from `activity_progress`; this story adds no progress table.
- Must not add: enrollment, joining or leaving, locked stops, course quizzes, a course assembly screen.
- Only `courses.theme` is new in the database.
- Screens get a studio mock first (story 8.2 rule).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-02.1–02.4 | Pure function over lectures, placements, lessons, activity counts and completed activities | Stop states, current stop, lecture states, course done | Unit — `npm run test:unit` |
| E05-REQ-01.2, 05.3 | Member reads a course with a draft lesson; a draft course; a deleted course | Draft lesson absent; not found for the other two | Integration — `npm run test:integration` |
| E05-REQ-04.1 | Insert a course with an unknown theme | Refused by the database | Integration |
| E05-REQ-01.1, 01.3, 03.1, 02.2 | Seeded member opens the lesson list, opens the sample course map, continues, completes the lesson, returns | Marker on the next stop; count on the list grew by one | Browser — `npm run test:e2e` |
| E05-REQ-03.2 | Open a later stop directly from the map | Lesson opens | Browser |
| E05-REQ-05.1 | Keyboard through the map | Focus follows course order; each stop has title and state in its name | Browser |
| E05-REQ-04.2 | Each theme in the studio mock | Its landmarks and marker render | Browser (studio) |

Verify: Sign in as the seeded member, open the sample course map, continue the current stop to its summary, go back to the map and see the marker one stop further.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-find-place-in-course/epic-find-place-in-course.md
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, sections Epic map (E05) and Journeys (UJ-3)
- design — .agents/skills/onda-design-system/references/patterns.md, Course Journey; prototype `_bmad-output/initiative-onda-v1/ux-quick-onda/.working/course-journey-space-v2.html`
- feature — docs/features/courses.md

## Notes

- Decision (2026-12-21), OQ-5: progress belongs to the lesson. Practice outside a course counts in every course that places the lesson.
- Decision (2026-12-21), OQ-7: a lecture is finished when all its stops are done. Members explore ahead freely.
- Decision (2026-12-21): no enrollment in this story. A course needs no joining.
- Docs sync: `docs/features/courses.md` (map Built, progress rules), `docs/data-models/public/courses.md` (`theme`), `docs/workflows/take-lesson.md` if the entry path changes.
