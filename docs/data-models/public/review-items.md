---
title: "public.review_items"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-31
related: [README.md, review-ratings.md, quiz-questions.md, lesson-flashcards.md, members.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0016-json-for-kind-content.md, ../../adr/0026-review-scheduling.md, ../../features/daily-review.md]
tags: [data-model, review, schedule]
---

# `public.review_items`

One question or flashcard in one member's review, with its current schedule. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The member who reviews the item. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of the item. |
| `question_id` | `uuid` | _Nullable._ FK to `public.quiz_questions`. |
| `flashcard_id` | `uuid` | _Nullable._ FK to `public.lesson_flashcards`. |
| `due_at` | `timestamptz` | When the item next returns. |
| `last_rated_at` | `timestamptz` | _Nullable._ When the member last rated it. |
| `schedule` | `jsonb` | The scheduler's state of the item. Shape below. Default `{}`. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## `schedule` shape

An empty object means the item has no rating yet. Otherwise it holds the card state of the scheduler ([ADR-0026](../../adr/0026-review-scheduling.md)).

## Constraints

- Exactly one of `question_id` and `flashcard_id` is set.
- `unique (member_id, question_id)` and `unique (member_id, flashcard_id)`.
- `(question_id, lesson_id)` references one row of `public.quiz_questions`. `(flashcard_id, lesson_id)` references one row of `public.lesson_flashcards`.
- `schedule` is a JSON object of at most 2 KiB.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | When the member finishes the lesson, or first answers a question of a finished one. |
| **Read** | Member | Per profile. |
| **Update** | Server | With each rating. |
| **Delete** | Never | An item of a removed lesson stays and is not offered. |

## Notes

- `due_at` is a column because the daily session filters and sorts by it ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- `schedule` and `due_at` can be rebuilt from [`review_ratings`](review-ratings.md).
- Applying an [update](../../adr/0050-lesson-updates.md) of a lesson creates the missing items of each member who has then finished it.
- No admin reads this table ([ADR-0010](../../adr/0010-member-rights.md)).
- Only a shared or published lesson that is not deleted has items. An item of a lesson that is later deleted stays and is not offered.

## Functions

Each function is one transaction. The server passes every instant, so the database holds no time zone rule.

| Function | Run by | Does |
| :--- | :--- | :--- |
| `public.complete_activity(member, activity, lesson, due_at)` | Server | Stores the completion. A repeat raises its `edition`. When it leaves every required activity in use done, calls `add_review_items`. |
| `public.add_review_items(member, lesson, due_at)` | Server | When the member has finished the lesson, creates their missing items of it, one for each question they have answered and each flashcard, due at `due_at`. |
| `public.review_session(now, day_start, day_end)` | The caller | Returns at most three items with `due_at` up to `now`, the longest-waiting first in random order, less the items rated between `day_start` and `day_end`. Returns a question's content without its key, or a flashcard's front and back. Skips an item of a lesson that is a draft or deleted, and an item whose question or flashcard is retired. |
| `public.store_review_rating(...)` | Server | Stores one rating and the item's new `schedule`, `due_at` and `last_rated_at`. Returns the rating, the new `due_at`, `ends_review` and `earns_star` (this rating ends the day's review and no earlier rating of the day did). Returns the stored result for a repeated `id`. Refuses an item that is not the member's (`ON008`), not due (`ON009`), a fourth item in the day (`ON010`) or of a lesson that is gone (`ON011`). |
