---
title: "public.review_items"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-22
related: [README.md, review-ratings.md, quiz-questions.md, lesson-flashcards.md, members.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0016-json-for-kind-content.md, ../../adr/0026-review-scheduling.md, ../../features/daily-review.md]
tags: [data-model, review, schedule]
---

# `public.review_items`

One question or flashcard in one member's review, with its current schedule. **Designed, not yet built.**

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
| **Create** | Server | When the member finishes the lesson. |
| **Read** | Member | Per profile. |
| **Update** | Server | With each rating. |
| **Delete** | Never | An item of a removed lesson stays and is not offered. |

## Notes

- `due_at` is a column because the daily session filters and sorts by it ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- `schedule` and `due_at` can be rebuilt from [`review_ratings`](review-ratings.md).
- No admin reads this table ([ADR-0010](../../adr/0010-member-rights.md)).
