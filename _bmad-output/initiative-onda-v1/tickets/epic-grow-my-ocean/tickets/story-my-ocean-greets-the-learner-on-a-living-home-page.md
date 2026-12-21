---
id: 2
type: story
title: "My Ocean greets the learner on a living home page"
parent: epic-grow-my-ocean
covers: [E06-REQ-06, E06-REQ-07]
okrs: [OKR-1]
invariants: [INV-1, INV-6]
context:
  - docs/features/my-ocean.md
  - docs/features/courses.md
  - docs/workflows/take-lesson.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - .agents/skills/onda-design-system/references/patterns.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: medium
---

# My Ocean greets the learner on a living home page

## Description

After sign-in the learner lands on a home page that opens with their reef, offers one action to keep learning, and lists courses and lessons below. The reef moves gently: bubbles, swaying coral, light and a few small fish.

## Requirements

- **E06-REQ-06.1 — Home:** WHEN a member signs in or opens Onda, the first screen shall show, in this order: a compact reef with their avatar, star total and streak; one keep-learning action; the courses and lessons list.
- **E06-REQ-06.2 — Reef link:** The compact reef shall open the full My Ocean screen.
- **E06-REQ-06.3 — Keep learning:** The action shall name its target and open it at the resume point. The target is the lesson the member last worked on if it is unfinished, else the current stop of the course they last learned in, else the first unfinished published lesson in list order. With nothing left to learn, the action is absent and a sentence says so.
- **E06-REQ-06.4 — One step to a lesson:** Every lesson shall stay reachable from the home page in one tap. The reef never stands between the learner and a lesson.
- **E06-REQ-06.5 — Existing paths:** Links and redirects that led to the lesson list shall lead to the home page. Review, My Ocean and Profile stay reachable from it.
- **E06-REQ-06.6 — Failure:** IF the reef data cannot be read, THEN the home page shall still show the keep-learning action and the list.
- **E06-REQ-07.1 — Motion:** The reef, compact and full, shall show rising bubbles, a gentle sway of corals, slow light rays and a few small fish crossing.
- **E06-REQ-07.2 — New coral:** WHEN the learner opens My Ocean from a lesson summary that earned a coral, that coral shall grow in once.
- **E06-REQ-07.3 — Reduced motion:** With the reduced-motion preference set, the reef shall be still and the new coral shall appear at once.
- **E06-REQ-07.4 — Decorative:** Moving elements carry no meaning, are hidden from assistive technology and never cover text or a control. Nothing flashes.
- **E06-REQ-07.5 — Cost:** Motion shall use CSS transforms and opacity only, with no animation library. The video and quiz screens get no motion.

## Invariants & Boundaries

- Must not add: spending stars, unlockable species, a time-lapse view, reminders, or any wording that pressures a return (INV-1).
- Must not change: reward rules, the reef's one-coral-per-lesson arrangement, the full My Ocean content.
- The fish are simple placeholder SVGs in the Onda palette, kept in `assets/onda/my-ocean/` and marked as placeholders in `assets/onda/README.md`, until the artwork set provides them.
- Screens get a studio mock first (story 8.2 rule).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E06-REQ-06.3 | Pure function over last activity, course maps and the lesson list: unfinished last lesson; finished lesson inside a course; nothing started; everything done | The named target in each case; none in the last | Unit — `npm run test:unit` |
| E06-REQ-06.1, 06.2, 06.4 | Member signs in | Home shows reef, keep-learning action, list in that reading order; reef opens My Ocean; a lesson opens in one tap | Browser — `npm run test:e2e` |
| E06-REQ-06.3 | Member leaves a lesson midway, returns home | The action names that lesson and resumes it | Browser |
| E06-REQ-06.5 | Sign-in, first-run end, lesson summary "back" and the header link | All land on the home page | Browser |
| E06-REQ-06.6 | Studio mock with the reef read failed | Action and list still render | Browser (studio) |
| E06-REQ-07.1, 07.4 | My Ocean with default motion | Animated decorative elements exist, are `aria-hidden`, and overlap no text or control | Browser |
| E06-REQ-07.3 | Reduced-motion emulation | No running animation on the reef | Browser |
| E06-REQ-07.5 | Video and quiz screens | No reef animation present | Browser |

Verify: Sign in on a phone-sized screen, watch the reef move on the home page, tap the keep-learning action, finish the lesson, open My Ocean from the summary and see the new coral grow in.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-grow-my-ocean/epic-grow-my-ocean.md
- design — .agents/skills/onda-design-system/references/patterns.md, My Ocean; `assets/onda/ocean.html` reef studies for mood
- feature — docs/features/my-ocean.md

## Notes

- Decision (2026-12-21): My Ocean is the learner's home after sign-in. The lesson list moves under it on the same page.
- Decision (2026-12-21): the reference for the nurture idea is the Forest app's behavior. Onda does not borrow the withering tree (INV-1).
- Docs sync: `docs/features/my-ocean.md` (home, motion), `docs/workflows/take-lesson.md` (entry), `docs/features/courses.md` if the list's place changes.
