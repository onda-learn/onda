---
title: "Manual test plan — reef scenes, daily visitors and motion"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-21
related:
  - 2026-12-21-learner-home-plan.md
  - ../../features/my-ocean.md
  - ../../../_project/testing/environment.md
---

# Manual test plan — reef scenes, daily visitors and motion

Holds only what automated tests cannot judge. Timebox: 90 minutes. Oracle: `docs/features/my-ocean.md`, then the design system skill.

## Setup

`npm run db:reset` first. `npm run build`, then the standalone server on port 3100 for the real flow. `npx next dev -p 3101` for the studio mocks (`/studio/ocean?state=…&day=N`, states `empty small second full full-2 full-3 full-4 large`; `/studio/home?state=courses|second-island|first&day=N`). Videos need internet; finish them with the player's own bar in the desktop browser pane, because headless automation stalls after about 60 s.

## Cases

| ID | Judge | Steps | Expected |
| --- | --- | --- | --- |
| RV-1 | The reef looks alive and attractive | Each scene at empty, 4 pieces, second island, full on all four scenes, home and My Ocean, 390 × 844, 360 × 640, 320 × 568 | Alive, balanced, nothing broken |
| RV-2 | Motion is calm and correct | Watch each scene 30 s | No creature backwards, upside down, jumping, leaving the frame, passing under a chip, hiding another, or oddly sized |
| RV-3 | Visitors change by day | `day` 1 to 8 on each scene | Different species and facing each day; coral, plants, rocks identical |
| RV-4 | More growth, more creatures | All growth states | 2 creatures at the start, one more for each creature piece |
| RV-5 | Home and My Ocean agree | Same state and day on both | Same visitors; on the real app too |
| RV-6 | Real lesson | Finish a lesson as a seed learner | New piece grows in once, sentence names the lesson, totals equal the rows |
| RV-7 | Reduced motion | Preference set | Everything still; new piece at once |
| RV-8 | Chips readable | All scenes | Legible over the light and the dark scene |
| RV-9 | Performance feel | Scroll with several islands, throttled CPU | No visible jank |
| RV-10 | Product rules | Every screen | Four close type sizes, short titles, no redundant headings, no technology talk, no words by star and flame |
| RV-11 | Earlier observations | See the session note | State for each whether it still reproduces |
