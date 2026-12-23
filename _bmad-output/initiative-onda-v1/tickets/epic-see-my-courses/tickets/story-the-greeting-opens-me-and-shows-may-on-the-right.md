---
id: 5
type: story
title: "The greeting opens Me and shows Mây on the right"
parent: epic-see-my-courses
covers: [E13-REQ-40, E13-REQ-41, E13-REQ-42]
okrs: [OKR-1]
context:
  - docs/features/my-ocean.md
  - docs/features/companion.md
  - docs/features/courses.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: low
---

# The greeting opens Me and shows Mây on the right

## Description

The home greeting shows the learner on the left and Mây on the right, and opens the Me page.

## Requirements

- **E13-REQ-40 — Layout:** The learner's avatar, larger, and name shall sit on the left. Mây's picture and line shall sit on the right.
- **E13-REQ-41 — Me:** The avatar and name shall open the Me page. Me leaves the bar and the rail.
- **E13-REQ-42 — No model:** With no model configured, Mây's picture opens nothing, as today.

## Invariants & Boundaries

- The greeting lines and their states do not change.
- The Me link has an accessible name.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E13-REQ-40, 41 | Home at 390 px and at 761 px | Learner left, Mây right; the avatar opens Me; no Me in the bar | Browser |
| E13-REQ-40 | Layout and sizes | Reads well on a phone | Manual |

## Notes

- Docs sync: `my-ocean.md` greeting, bottom bar, wide screens.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-see-my-courses/epic-see-my-courses.md
