---
id: 1
type: story
title: "Review items are scheduled for each learner"
parent: epic-review-every-day
covers: [E09-REQ-1, E09-REQ-2, E09-REQ-3, E09-REQ-4, E09-REQ-5, E09-REQ-6, E09-REQ-7, E09-REQ-8, E09-REQ-9]
okrs: [OKR-1]
invariants: [INV-1, INV-6, INV-8]
context:
  - docs/features/daily-review.md
  - docs/workflows/review-daily.md
  - docs/adr/0026-review-scheduling.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0011-database-clients.md
  - docs/data-models/public/lesson-flashcards.md
  - docs/data-models/public/review-items.md
  - docs/data-models/public/review-ratings.md
  - docs/features/my-ocean.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: []
refined: true
hitl: false
risk: high
---

# Review items are scheduled for each learner

## Description

The data and the server side of daily review, with no screen. Three tables, the one module that calls the scheduler, the creation of a learner's items when they finish a lesson, the read of today's session and the write of a rating. Story 2 puts screens on it.

## Requirements

- **E09-REQ-1 — Tables:** One migration shall create `lesson_flashcards`, `review_items` and `review_ratings` exactly as their data-model pages state, with their access rules. A flashcard follows its lesson's draft lock and version.
- **E09-REQ-2 — Scheduler:** One server module shall be the only code that imports `ts-fsrs`, with the settings of ADR-0026. Given an item's state, a rating and a time, it returns the new state and the next return. A lint rule enforces the single import.
- **E09-REQ-3 — Items on completion:** WHEN the server records the completion that finishes a lesson, it shall create one review item for each question and each flashcard of that lesson for that member, due the next day in the organization's time zone, in the same transaction. A second completion creates nothing. One migration step creates the items of lessons that members finished before this story.
- **E09-REQ-4 — Today's session:** One read shall return, for the caller, at most three items that are due, the longest-waiting first, in random order, less the items the caller already rated today. It returns each item as the learner may see it: a question without its key, or a flashcard's front and back. It leaves out items of a lesson that is deleted or not published. It returns no count of waiting items.
- **E09-REQ-5 — Rating a question:** The server shall score the answer and store the attempt as it does in a lesson. A wrong answer stores the rating `again` in the same call. After a correct answer, a second call stores `hard`, `good` or `easy` for that attempt. A correct answer with no rating leaves the item due.
- **E09-REQ-6 — Rating a flashcard:** One call shall store `again`, `hard`, `good` or `easy` for a flashcard item.
- **E09-REQ-7 — One write:** Each rating shall store the rating and the item's new state and return date in one transaction, be safe to send twice with the same id, and be refused for an item of another member, for a fourth distinct item on one day, and for an item that is not due.
- **E09-REQ-8 — Learning day:** A rating shall count as learning on its day for the daily star and the streak.
- **E09-REQ-9 — Seed:** The sample lessons shall carry flashcards on at least two lessons and none on at least one.

## Invariants & Boundaries

- Must not add: a screen, a reminder, a setting, a count of waiting items anywhere in a response.
- Must not change: how a lesson scores answers, an existing migration, the older review list.
- An answer in the older review list does not change a schedule.
- The browser never computes a schedule. Only the server writes the two review tables.
- Write the failing test before each behavior.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E09-REQ-1 | Read and write the three tables as each of the six callers | The rules of the three pages hold; no admin reads another member's items or ratings | Integration |
| E09-REQ-2 | Rate one fresh item again and another easy; rate an item good three times | The first is due earlier; each return is on a later day than the rating; intervals grow | Unit |
| E09-REQ-2 | Rebuild every item's state from its stored ratings | Equal to the stored state | Integration |
| E09-REQ-3 | Finish a lesson with two questions and three flashcards; finish it again; finish a lesson with no flashcard | Five items due the next day; no new item; items for the questions only | Integration |
| E09-REQ-4 | Eight due items; then rate two; an item of a deleted lesson | Three items; then one; never the deleted lesson's; no key in any question | Integration |
| E09-REQ-5 | Answer wrong; answer right and send no rating; answer right and rate hard | `again` stored and the item due tomorrow or later; the item still due; `hard` stored with its attempt | Integration |
| E09-REQ-7 | Send one rating twice; rate another member's item; rate a fourth item today; rate an item due next week | One row; refused; refused; refused | Integration |
| E09-REQ-8 | A member whose only action today is one flashcard rating | Today is a learning day in My Ocean | Unit, integration |
| Regression | The whole existing suite | Passes | All bands |

Verify: After `npm run db:reset`, finish a sample lesson as the seeded member, move the clock one day in a test, and read the session.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-review-every-day/epic-review-every-day.md
- contract — docs/data-models/public/review-items.md, review-ratings.md, lesson-flashcards.md
- decision — docs/adr/0026-review-scheduling.md

## Notes

- Docs sync: the three table pages and both indexes (Built); `docs/features/my-ocean.md` for the learning day; `docs/testing/test-data.md` if the seed rule changes.
- Check the licence of `ts-fsrs` in the lockfile before adding it (MIT expected).
- Time in tests comes from an injected clock, never from a sleep.
