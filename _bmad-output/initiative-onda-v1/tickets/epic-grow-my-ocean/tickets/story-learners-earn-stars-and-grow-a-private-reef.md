---
id: 1
type: story
title: "Learners earn stars and grow a private reef"
parent: epic-grow-my-ocean
covers: [E06-REQ-01, E06-REQ-02, E06-REQ-03, E06-REQ-04, E06-REQ-05]
okrs: [OKR-1]
invariants: [INV-1, INV-6]
context:
  - docs/features/learning-progress.md
  - docs/adr/0005-language-and-time.md
  - docs/adr/0010-member-rights.md
  - docs/research/02-behavioral-science/behavioral-design-guide.md
  - .agents/skills/onda-design-system/references/patterns.md
  - assets/onda/README.md
  - docs/development-guide/implementation-rules.md
after: ["1.1"]
refined: true
hitl: false
risk: medium
---

# Learners earn stars and grow a private reef

## Description

Each learner has My Ocean: one private reef that gains a coral for every lesson they finish, a star total and a streak. After a lesson, the summary lists each reward on its own line. A break ends a streak and takes nothing away.

## Requirements

- **E06-REQ-01.1 — Learning day:** A learning day is a day, in the organization's time zone, on which the member completed an activity or submitted an answer.
- **E06-REQ-01.2 — Time zone:** The installation shall read the organization's time zone from one setting, an IANA name, with `UTC` as the default (ADR-0005).
- **E06-REQ-02.1 — Daily star:** The first learning of a day shall earn 1 star.
- **E06-REQ-02.2 — Lesson reward:** Completing a lesson shall earn 3 stars, once per lesson. Repeating a lesson earns no lesson reward.
- **E06-REQ-02.3 — Streak bonus:** Reaching 3, 7, 14, 30, 90 and 365 consecutive learning days shall earn 3, 10, 30, 100, 300 and 1,200 stars, each once per streak.
- **E06-REQ-02.4 — Streak:** A streak counts consecutive learning days ending today or yesterday. A missed day starts a new streak at the next learning day.
- **E06-REQ-02.5 — Nothing lost:** Stars and corals shall never decrease: not after a break, not when an admin removes a lesson or rearranges a course.
- **E06-REQ-02.6 — One total:** Stars and the reef belong to the person and span standalone lessons and every course. There are no levels.
- **E06-REQ-03.1 — Reef:** My Ocean shall show one reef with one coral for each lesson the member completed, in a stable arrangement, using `assets/onda/my-ocean/`.
- **E06-REQ-03.2 — What changed:** My Ocean shall say in text what the latest growth was and why, for example "A new coral for finishing <lesson>".
- **E06-REQ-03.3 — Secondary numbers:** The star total and the streak shall show smaller than the reef, each with a text label.
- **E06-REQ-03.4 — Empty and return:** With no completed lesson, My Ocean shall invite the member to a first lesson. After a break it shall welcome the member with no countdown, no lost-streak warning and no guilt wording.
- **E06-REQ-03.5 — Audience:** My Ocean shall state that only the member sees it (INV-6). No other member, admin included, can read another member's stars, streak or reef through the app.
- **E06-REQ-04.1 — Summary rewards:** WHEN a lesson ends, the summary shall list the rewards earned by that completion as separate lines: daily star, lesson reward, streak bonus. A repeat with no reward shows none.
- **E06-REQ-05.1 — Entry:** The learner navigation shall offer My Ocean beside the lesson list and review.
- **E06-REQ-05.2 — Text first:** Artwork is decorative. Every count and change is available as text and in reading order.

## Invariants & Boundaries

- Must not add: reminders, notifications, leaderboards, a shared ocean, levels, streak freezes, or any wording that pressures a return (INV-1).
- Must not change: scoring, progress saving and the lesson flow.
- Rewards are derived from the member's own activity completions and attempts. This story stores no star ledger. Ceiling: a later change to the schedule changes past totals; add a ledger when the schedule must be frozen.
- Screens get a studio mock first (story 8.2 rule).

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E06-REQ-02.1–02.4 | Pure function: one new lesson a day for seven days | 41 stars: 7 daily, 21 lesson, 13 bonus; streak 7 | Unit — `npm run test:unit` |
| E06-REQ-02.2 | Same lesson completed again on a later day | Daily star only | Unit |
| E06-REQ-02.3, 02.4 | Three days, one missed day, three days | Two 3-day bonuses; streak 3; total keeps the first streak's stars | Unit |
| E06-REQ-01.1 | Learning at 23:30 and 00:30 local in a non-UTC zone | Two learning days | Unit |
| E06-REQ-02.5 | Admin soft-deletes a lesson the member finished | Same stars and corals | Integration — `npm run test:integration` |
| E06-REQ-03.5 | Another member and an admin request the first member's ocean data | No rows | Integration |
| E06-REQ-04.1, 03.1, 03.2 | Seeded member finishes a first lesson, opens My Ocean | Summary lists daily star and lesson reward separately; one coral; the change sentence names the lesson | Browser — `npm run test:e2e` |
| E06-REQ-03.4 | Member with no completed lesson opens My Ocean | Invitation to a first lesson | Browser |
| E06-REQ-05.1 | Navigation from lessons to My Ocean and back | Works by touch and keyboard | Browser |

Verify: Sign in as the seeded member, finish a sample lesson, read the separate reward lines on the summary, open My Ocean and see one coral with its sentence.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-grow-my-ocean/epic-grow-my-ocean.md
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, sections Epic map (E06) and Journeys (UJ-4, UJ-5)
- design — .agents/skills/onda-design-system/references/patterns.md, My Ocean; `assets/onda/ocean.html`
- adr — docs/adr/0005-language-and-time.md

## Notes

- Decision (2026-12-21), OQ-8: a learning day is any day with a completed activity or a submitted answer. A lesson rewards once. Totals span everything. No levels.
- Decision (2026-12-21): the PRD's proposed reward schedule and its two assumptions are adopted for the trial as written.
- Decision (2026-12-21): one coral per completed lesson, so a learner can explain each change.
- Docs sync: new `docs/features/my-ocean.md` (rules, Built), index in `docs/features/README.md`, `docs/workflows/take-lesson.md` (summary rewards), `CONTRIBUTING.md` and `.env.example` for the time zone setting.
