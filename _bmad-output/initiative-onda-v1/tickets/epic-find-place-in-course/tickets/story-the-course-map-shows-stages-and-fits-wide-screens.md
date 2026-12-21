---
id: 2
type: story
title: "The course map shows stages and fits wide screens"
parent: epic-find-place-in-course
covers: [E05-REQ-06, E05-REQ-07, E05-REQ-08, E05-REQ-09]
okrs: [OKR-1]
invariants: [INV-2, INV-10]
context:
  - docs/features/courses.md
  - .agents/skills/onda-design-system/references/patterns.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/.working/course-journey-space-v2.html
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: medium
---

# The course map shows stages and fits wide screens

## Description

The map follows the rest of the Space V2 prototype. A lecture is a stage: its landmark opens a card with the stage's lessons. A control returns to the member's stop, the marker travels after a finished lesson, and a wide screen shows the summary beside the map. No data changes.

## Requirements

- **E05-REQ-06.1 — Stage label:** Each landmark shall show its lecture title and its place among the shown lectures ("2/5").
- **E05-REQ-06.2 — Stage card:** WHEN a member presses a landmark, Onda shall show that stage's card: the lecture title, its place, each of its stops in order with its state, and one action for the stage.
- **E05-REQ-06.3 — Rows:** A done stop shall read as done, the current stop shall show the lesson's stars, and a later stop shall carry no lock. Every row opens its lesson (INV-2).
- **E05-REQ-06.4 — Stage action:** The card's action shall continue the current stop WHEN the stage holds it, and otherwise open the stage's first stop.
- **E05-REQ-06.5 — Dialog:** On a phone the card shall open as a dialog that traps focus, closes with Escape and a close control, and returns focus to the landmark.
- **E05-REQ-07.1 — My position:** The map shall offer one control that scrolls to the current stop. It is hidden WHEN the course is complete.
- **E05-REQ-08.1 — Travel:** WHEN a member returns to the map from a lesson they just finished, the marker shall travel along the path from the finished stop to the new current stop, once.
- **E05-REQ-08.2 — Still:** With reduced motion, or on any other visit, the marker shall stand on the current stop without travel.
- **E05-REQ-09.1 — Wide screen:** From 761 px wide, the map shall show two columns: on the left the course title, progress, the current stage's card and the position control; on the right the scrolling map. The pinned phone action is absent.
- **E05-REQ-09.2 — Selected stage:** On a wide screen, pressing a landmark shall show its stage in the left card instead of a dialog.
- **E05-REQ-09.3 — Phone unchanged:** Below 761 px the map shall keep its current layout and pinned action.
- **E05-REQ-09.4 — Themes:** All three themes shall follow the same layout.

## Invariants & Boundaries

- Must not change: tables, migrations, progress rules, lesson order.
- Must not add: locked stops, stage quizzes, stage rewards, world names that are not lecture titles.
- Words follow the product owner's rules: stock `text-sm` to `text-xl` only, short labels, no heading that repeats another, no word beside the star or flame icon, no system talk.
- Only the course map gets a wide layout in this story.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-06.4 | Pure function over a stage and the current stop | Continue target or first stop | Unit — `npm run test:unit` |
| E05-REQ-06.1–06.3, 06.5 | Phone: press a landmark, tab through, Escape | Card with stops in order and states; focus trapped and returned | Browser — `npm run test:e2e` |
| E05-REQ-07.1 | Scroll away, press the control | Current stop in view; control absent on a complete course | Browser |
| E05-REQ-08.1, 08.2 | Finish the current lesson, return to the map; reload; reduced motion | Travel once; none on reload; none with reduced motion | Browser |
| E05-REQ-09.1–09.4 | 1280×800 in each theme; press a landmark | Two columns, no pinned action, left card changes, no sideways scroll | Browser (studio) |
| E05-REQ-09.3 | 390×844 | Existing map tests pass unchanged | Browser |

Verify: At 1280 px open the sample course, press another landmark and see its lessons on the left; at 390 px press a landmark and see the card as a dialog.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-find-place-in-course/epic-find-place-in-course.md
- design — prototype `_bmad-output/initiative-onda-v1/ux-quick-onda/.working/course-journey-space-v2.html`
- feature — docs/features/courses.md

## Notes

- Decision (2026-12-21): a stage is a lecture. No new table.
- Decision (2026-12-21): the prototype's "Preview" and "Review" row labels and its "Space journey" tag are dropped as redundant; the row state shows as an icon.
- Docs sync: `docs/features/courses.md`.
