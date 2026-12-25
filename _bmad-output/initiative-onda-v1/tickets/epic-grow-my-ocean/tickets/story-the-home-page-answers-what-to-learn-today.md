---
id: 3
type: story
title: "The home page answers what to learn today"
parent: epic-grow-my-ocean
covers: [E06-REQ-08, E06-REQ-09, E06-REQ-10]
okrs: [OKR-1]
invariants: [INV-1, INV-2, INV-6]
context:
  - docs/features/my-ocean.md
  - docs/features/courses.md
  - docs/workflows/take-lesson.md
  - .agents/skills/onda-design-system/references/DESIGN.md
  - .agents/skills/onda-design-system/references/patterns.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: [2]
refined: true
hitl: false
risk: medium
---

# The home page answers what to learn today

## Description

The home page shrinks to three blocks that fit one phone screen: a greeting from Mây, the reef, and one keep-learning card. Courses follow as a row of cards. The full lesson list moves to its own tab, and a bottom bar replaces the text links.

## Requirements

- **E06-REQ-08.1 — First screen:** At 390 × 844 the home page shall show, without scrolling: the greeting, the reef with star and streak chips, and the keep-learning card with its action. At 360 × 640 the keep-learning action shall still be in view.
- **E06-REQ-08.2 — Greeting:** The greeting shall show the member's avatar, their display name and one short line spoken by Mây. The line depends on the state: no learning yet; learned today; back after two or more days without learning; otherwise a plain welcome. No line mentions a missed day, a lost streak or a deadline (INV-1).
- **E06-REQ-08.3 — Reef:** The reef shall be the main picture. The star total and the streak shall sit on it as two small labelled chips with a solid background. The streak chip is absent while the streak is zero. A named link opens My Ocean.
- **E06-REQ-08.4 — Playful reef:** WHEN the learner presses the reef, a short burst of bubbles shall rise. The burst is decorative, unavailable to keyboard and assistive technology, and absent under reduced motion.
- **E06-REQ-08.5 — Keep-learning card:** The card shall show the target lesson's title, its activity count, the member's progress in it as text and a bar, and one action. It is the only element on the page in the primary action color. The target rule of story 6.2 is unchanged. With nothing left to learn, the card says so and offers the lesson tab.
- **E06-REQ-09.1 — Courses:** Below the first screen, each published course shall be one card in a horizontal row: theme artwork, title, "N of M stops" and a link to its map. The row is a list in reading order and scrolls by touch and keyboard. With no course, the row is absent.
- **E06-REQ-09.2 — Lesson tab:** The full grouped list of courses and lessons shall live on its own screen, unchanged in content and order.
- **E06-REQ-10.1 — Bottom bar:** A bottom bar shall offer Home, Lessons, Review and Me, each with an icon and a text label, the current one marked in text for assistive technology. It shows on those four screens and on My Ocean, and never inside a lesson, a review question, or first-run and sign-in screens.
- **E06-REQ-10.2 — Paths:** Sign-in and first-run shall end on Home. Existing "back to lessons" links keep leading to the lesson tab, except the summary and My Ocean, which lead Home.
- **E06-REQ-10.3 — Failure:** IF the reef data cannot be read, THEN Home shall still show the greeting, the keep-learning card and the courses.

## Invariants & Boundaries

- Supersedes E06-REQ-06.1 and 06.4 of story 6.2: the lesson list leaves the home page. The lesson being learned and every course stay one tap away; other lessons are two taps away through the Lessons tab.
- E06-REQ-10.2 is superseded for the summary since 2026-12-25: the maintainer chose the next lesson as its main action, and Home stays one quiet tap away. [Practice and progress](../../../../../docs/features/learning-progress.md#the-lesson-summary) holds the rule. My Ocean still leads Home.
- Must not change: reward rules, the full My Ocean screen, the course map, lesson and review flows.
- Must not add: notifications, badges with counts on the bar, streak warnings.
- Icons are simple original SVGs in the Onda palette, or text-only if none fits; no icon library.
- Screens get a studio mock first (story 8.2 rule).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E06-REQ-08.2 | Pure function over last learning day, today and whether anything was learned | The right greeting key in each of the four states | Unit — `npm run test:unit` |
| E06-REQ-08.1 | Member with one finished lesson opens Home at 390 × 844 and 360 × 640 | Greeting, reef and action in view at the first size; action in view at the second | Browser — `npm run test:e2e` |
| E06-REQ-08.3, 08.5 | Same member | Chips show stars and streak as text; the card names the next lesson with its progress; one primary action | Browser |
| E06-REQ-08.4 | Press the reef; then with reduced motion | Bubbles appear; none under reduced motion; no focusable element added | Browser |
| E06-REQ-09.1, 09.2 | Home, then the Lessons tab | Course card opens the map; the tab shows the full grouped list | Browser |
| E06-REQ-10.1 | Each of the five screens; a lesson activity; sign-in | Bar present with the current item marked on the five; absent on the others | Browser |
| E06-REQ-10.2 | Sign-in, first-run end, the quiet Home action of the summary, My Ocean back | All land on Home | Browser |
| E06-REQ-10.3, 08.5 | Studio mocks: reef read failed; nothing left to learn; no courses; long names in Vietnamese at 320 px | Each renders with no overlap and no horizontal page scroll | Browser (studio) |

Verify: Sign in on a phone-sized screen. Without scrolling, read Mây's greeting, see the reef and tap Keep learning. Come back, tap the reef for bubbles, open a course from its card and the full list from the Lessons tab.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-grow-my-ocean/epic-grow-my-ocean.md
- previous — story 6.2 in the same folder
- design — .agents/skills/onda-design-system/references/DESIGN.md and patterns.md

## Notes

- Decision (2026-12-21): the home page answers one question, "what do I learn today?". Fun sits in three moments: Mây's greeting, the new coral, and the reef's response to a press.
- Decision (2026-12-21): other lessons may be two taps from Home, in exchange for a shorter page.
- Docs sync: `docs/features/my-ocean.md` (home), `docs/workflows/take-lesson.md` (entry), `docs/features/courses.md` (where the list lives).
