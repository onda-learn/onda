---
id: 2
type: story
title: "A learner does the daily review"
parent: epic-review-every-day
covers: [E09-REQ-20, E09-REQ-21, E09-REQ-22, E09-REQ-23, E09-REQ-24, E09-REQ-25]
okrs: [OKR-1, OKR-4]
invariants: [INV-1, INV-8]
context:
  - docs/features/daily-review.md
  - docs/workflows/review-daily.md
  - docs/features/my-ocean.md
  - docs/features/learning-progress.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
after: [1]
refined: true
hitl: false
risk: medium
---

# A learner does the daily review

## Description

The screens of daily review on the services of story 1: the invitation on the home page, the session with its two kinds of item, and its end. Each screen has its mock in the studio first, in every state, and production uses the same components.

## Requirements

- **E09-REQ-20 — Invitation:** WHILE the learner has an item due and has rated fewer than three today, the home page shall offer the review beside what to learn today. It shows no number of waiting items.
- **E09-REQ-21 — Question item:** The session shall show a question unanswered, send the answer to the server and show the feedback. After a wrong answer it offers the video before that quiz and then the next item. After a correct answer it asks for Hard, Good or Easy before the next item.
- **E09-REQ-22 — Flashcard item:** The session shall show the front, turn the card on request, and then ask for Again, Hard, Good or Easy.
- **E09-REQ-23 — End and empty:** After the last item the session shall say the review is done and offer a lesson. With nothing due, the Review screen says so and offers a lesson. Neither mentions missed days or a count.
- **E09-REQ-24 — Leaving:** The learner can leave after any item. What they rated is kept, and the rest stays due.
- **E09-REQ-25 — Place and form:** The session opens from the home page and from Review. The older list of answered questions stays reachable from Review. Screens follow the design system: the narrow type scale, short copy, no system wording, both languages, a phone at 390 px and the reading column from 761 px. Controls are reachable by keyboard and named for assistive technology, and turning a card respects reduced motion.

## Invariants & Boundaries

- Must not add: a reminder, a count of waiting items, a reward of its own, a timer.
- Must not change: the lesson screens, how a lesson scores answers.
- The browser never decides a result or a schedule.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E09-REQ-20..24 | One journey: a member with a finished lesson, one day later, opens home, starts the review, answers one question wrong, one right and rates it, turns a flashcard and rates it | The end screen; three ratings stored with the expected values; home no longer offers the review; a reload keeps it so | Browser, one test |
| E09-REQ-23 | The Review screen with nothing due; the session view states in the studio | Each state renders; no number of waiting items in any | Unit, studio |
| E09-REQ-24 | Leave after the first item and come back | Two items left | Integration |
| E09-REQ-25 | Message keys in both languages; the studio states at 390 px and 1280 px | Keys match; no overflow | `npm run check:messages`, studio test |
| Regression | The whole existing suite | Passes | All bands |

Verify: As the seeded member, finish a sample lesson, set the items due in a test helper, and do the review on a phone-sized screen in both languages.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-review-every-day/epic-review-every-day.md
- rules — docs/features/daily-review.md
- steps — docs/workflows/review-daily.md

## Notes

- Docs sync: `docs/features/daily-review.md` and `docs/workflows/review-daily.md` to `shipped: true`; both indexes; `docs/features/my-ocean.md` for the home page.
- Use the `onda-design-system` and `e2e-test-builder` skills. The browser test signs in with `signInAs`.
- The journey needs a way to make items due without waiting a day: a test helper that writes `due_at` with the service role.
