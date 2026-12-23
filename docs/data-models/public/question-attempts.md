---
title: "public.question_attempts"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, quiz-questions.md, members.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0016-json-for-kind-content.md, ../../features/learning-progress.md]
tags: [data-model, learning, attempts]
---

# `public.question_attempts`

One answer that a member submitted to a question. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. The browser supplies it with the submission. |
| `member_id` | `uuid` | FK to `public.members`. The member who answered. |
| `question_id` | `uuid` | FK to `public.quiz_questions`. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of that question. |
| `response` | `jsonb` | What the member answered. Shape below. |
| `is_correct` | `boolean` | The result that the server scored. |
| `created_at` | `timestamptz` | When the server stored the attempt. |

## `response` shape

The shape follows the `kind` of the question.

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `single_choice` | `choice_id` | The `id` of the choice that the member selected. |

## Constraints

- `(question_id, lesson_id)` references one row of `public.quiz_questions`.
- `response` is a JSON object of at most 4 KiB.
- The lesson is shared or published when the server stores the attempt.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Member | Per profile. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |

## Notes

- A second submission with the same `id` stores nothing. The server returns the stored result ([ADR-0011](../../adr/0011-database-clients.md)).
- No admin reads this table ([ADR-0010](../../adr/0010-member-rights.md)).
- The server checks that `response` names a choice of its question ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- [My Ocean](../../features/my-ocean.md) counts the day of each attempt as a learning day.
- `lesson_id` lets one read list the lessons that a member has practiced.

## Return counts

`public.learning_return_counts()` measures how many members come back. **Built.**

- It returns one row with two counts: members who learned on exactly one day, and members who learned on two or more days. A day counts when it has an attempt or a [review rating](review-ratings.md). Days are UTC dates.
- It returns no member id.
- It runs with its owner's rights. The operator calls it from Studio's SQL editor.
- No API role may execute it. If a session still reaches the body, it raises SQLSTATE `ON001`. The list of custom values is `server/sqlstates.ts`.
