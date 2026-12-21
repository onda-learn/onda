---
id: 2
type: story
title: "Learner screens have mocks in a dev-only studio"
parent: epic-connect-invited-members
covers: [E08-REQ-04, E08-REQ-05]
okrs: []
invariants: [INV-6]
context:
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/01-video.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/02-quiz.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/03-retry.png
  - _bmad-output/initiative-onda-v1/ux-quick-onda/screenshots/04-correct.png
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: medium
---

# Learner screens have mocks in a dev-only studio

## Description

A dev-only `/studio` route shows each learner screen and state as a whole-screen mock built from real app components and typed fixtures. Each later UI story builds its production screen to match its mock.

## Requirements

- **E08-REQ-04.1 — Screens:** The studio shall offer mocks for sign-in, set password, lesson list with courses and lectures, video, quiz question, wrong feedback, correct feedback, summary and review.
- **E08-REQ-04.2 — States:** The studio shall offer a mock for each EXPERIENCE.md state pattern: loading video, playback error, access lost, checking, offline submission, save failed, empty review list.
- **E08-REQ-04.3 — Selection:** WHEN a contributor opens a screen's mock with `?state=<name>`, the studio shall show that state as a whole screen.
- **E08-REQ-04.7 — Index:** The studio start page shall list every mock from `app/studio/screens.ts`.
- **E08-REQ-04.4 — Real components:** Each mock shall render real app components from typed fixtures in its `_data/` folder, with no network call or Server Action.
- **E08-REQ-04.5 — Privacy notice:** The video mock shall show the progress privacy notice of INV-6 and D-1.
- **E08-REQ-04.6 — Patterns:** Each mock shall follow the EXPERIENCE.md component patterns: one prominent action, a visible exit, 44-pixel targets, words with color.
- **E08-REQ-05.1 — Absent in production:** IF Onda is built for production, THEN a request for `/studio` shall return 404.
- **E08-REQ-05.3 — CI:** CI shall run the studio's dev-server browser tests beside the production-build browser tests.
- **E08-REQ-05.2 — One direction:** IF production code imports from `app/studio/`, THEN lint shall fail.

## Invariants & Boundaries

- Binding invariants: `INV-6` (visible audience)
- Must not change: the production routes; the studio adds no data access.
- The ocean illustration's frequency is open in the UX; mocks keep it out until the founder decides.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist for this story; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-04.1, 04.2, 04.3, 04.7 | `next dev`, open every mock listed in `screens.ts` with each of its states | Each renders without a console error | Browser — `npm run test:e2e` (dev server project) |
| E08-REQ-04.4 | Network blocked during the studio test | Every mock still renders | Browser — `npm run test:e2e` |
| E08-REQ-04.5 | `/studio?state=video` | The privacy notice text is visible | Browser — `npm run test:e2e` |
| E08-REQ-05.1 | Production build output | No `/studio` route in the build manifest | Unit — `npm run test:unit` |
| E08-REQ-05.2 | A fixture production file imports from `app/studio/` | `npm run lint` fails | Unit — `npm run test:unit` (lint rule test) |
| E08-REQ-04.6 | Maintainer reviews the mocks on a phone | Each matches EXPERIENCE.md and the screenshots | Manual |

Verify: In `next dev`, open `/studio` on a phone and step through every screen and state.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section State patterns
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section Component patterns
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/.working/video-quiz.html
- convention — docs/development-guide/implementation-rules.md, section Studio mocks

## Notes

- Decision (2026-12-21): The maintainer added this story right after the scaffold. A UI story starts only when its mock exists.
- Assumption: Sign-in and set-password mocks follow the same component patterns, because the UX covers only the lesson screens.
- Release checks: none directly. Stories 8.5 and 1.1 match these mocks.
