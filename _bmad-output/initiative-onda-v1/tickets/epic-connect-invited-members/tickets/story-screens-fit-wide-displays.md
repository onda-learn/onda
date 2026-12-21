---
id: 8
type: story
title: "Screens fit wide displays"
parent: epic-connect-invited-members
covers: [E08-REQ-25]
okrs: []
invariants: []
context:
  - .agents/skills/onda-design-system/references/DESIGN.md
  - docs/features/my-ocean.md
  - docs/development-guide/implementation-rules.md
after: [5]
refined: true
hitl: false
risk: low
---

# Screens fit wide displays

## Description

Onda is built for phones. From 761 px every screen uses the room: the bottom bar becomes a left rail, and the content sits in a container that suits the screen. Below 761 px nothing changes. The course map already has its own wide layout (E05-REQ-09).

## Requirements

- **E08-REQ-25.1 — Rail:** From 761 px, the bottom bar shall become a left rail: the Onda mark, then Home, Lessons, Review and Me with icon and label, the current item marked. The links, their order and their accessible names stay the same. There is no bottom bar on wide screens. Screens without the bar on a phone (lesson flow, review question, first run, sign-in) get no rail.
- **E08-REQ-25.2 — Width:** Content shall sit in a container of at most 1190 px beside the rail. Reading and form screens (review, profile, language, privacy, sign-in, set-password, access-lost, quiz, summary) shall use a centred column of at most 640 px.
- **E08-REQ-25.3 — Home:** Home shall show two columns: the reef large on the left with its flame and star chips, and on the right the greeting, the keep-learning card and the course cards. At 1280 x 800 the reef and the keep-learning action are visible without scrolling.
- **E08-REQ-25.4 — Lessons:** The Lessons tab shall list lessons in a grid of two or three columns.
- **E08-REQ-25.5 — Lesson flow:** The video shall be centred, up to 820 px wide and 16:9, with the step action below it and in view at 800 px tall. The quiz and the summary shall use the reading column.
- **E08-REQ-25.6 — My Ocean:** My Ocean shall show the current island large on the left and the finished islands in a grid beside it. The chips stay on the reef.
- **E08-REQ-25.7 — Phone unchanged:** Below 761 px every screen shall look and behave as before.
- **E08-REQ-25.8 — Same rules:** Wide screens shall use only the stock sizes `text-sm`, `text-base`, `text-lg` and `text-xl`, add no copy, and never scroll sideways at 761, 1024, 1280, 1440 and 1920 px. Targets, focus order and the `nav` landmark stay correct.

## Invariants & Boundaries

- Must not add: a new breakpoint, new copy, a second navigation component, a different design for any screen below 761 px.
- Must not change the course map layout.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-25.1 | Open home at 1280 x 800, then at 390 px | Rail on the left, current item marked, no bar; at 390 px the bar and no rail | Browser — `npm run test:e2e` |
| E08-REQ-25.2, 25.5 | Open the video, the quiz and privacy mocks at 1280 px | Video at most 820 px, action in view; quiz and privacy at 560 to 640 px; no rail | Browser |
| E08-REQ-25.3 | Open home at 1280 x 800 | Reef at least 540 px wide, with the keep-learning action, inside the viewport | Browser |
| E08-REQ-25.4, 25.6 | Open the lessons and My Ocean mocks at 1280 px | Lesson cards share a row; finished islands sit right of the reef | Browser |
| E08-REQ-25.7 | Run the phone suite | Every existing test passes unchanged | Browser |
| E08-REQ-25.8 | Every mock state and each real screen at five widths | No sideways scroll; font sizes only 14, 16, 18, 20 px | Browser |

Verify: Open `/studio/home` at 1280 x 800 and see the rail, the large reef and the keep-learning card without scrolling.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md
- design — docs/brand/screens/course-map-wide-space.png, `wide:` variant in `app/globals.css`

## Notes

- Docs sync: `docs/features/my-ocean.md` (The bottom bar, Wide screens), `.agents/skills/onda-design-system/references/`.
