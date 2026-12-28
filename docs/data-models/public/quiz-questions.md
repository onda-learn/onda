---
title: "public.quiz_questions"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-28
related: [README.md, lesson-activities.md, quiz-question-keys.md, question-attempts.md, ../../adr/0011-database-clients.md, ../../adr/0016-json-for-kind-content.md, ../../features/lesson-activities.md]
tags: [data-model, quiz, questions]
---

# `public.quiz_questions`

One question of a Quiz activity. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `activity_id` | `uuid` | FK to `public.lesson_activities`. The Quiz that holds the question. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of that activity. |
| `kind` | `text` | `text` + `CHECK`: `single_choice`. |
| `position` | `integer` | Order within the Quiz, lowest first. |
| `content` | `jsonb` | The question as the learner sees it. Shape below. |
| `retired_at` | `timestamptz` | _Nullable._ When an update of the lesson replaced or removed this question. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## `content` shape

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `single_choice` | `prompt` | The question text. |
| `single_choice` | `choices` | An ordered array of `{ id, text }`. Each `id` is a `uuid`. |

## Constraints

- `unique (activity_id, position)` among the rows that are not retired, checked at the end of the write.
- `position` is at least 1.
- `(activity_id, lesson_id)` references one row of `public.lesson_activities`. Deleting the activity deletes its questions.
- `(id, lesson_id)` is unique.
- `kind` never changes after creation.
- `content` is a JSON object of at most 32 KiB.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Member | As the lesson, while `retired_at` is empty. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. |

## Notes

- A retired row stays for the learning records that point at it ([ADR-0050](../../adr/0050-lesson-updates.md)).
- `content` holds no correct answer and no explanation. Those are in [`quiz_question_keys`](quiz-question-keys.md) ([ADR-0011](../../adr/0011-database-clients.md)).
- A choice keeps its `id` when its text or its order changes.
- The server validates `content` against the schema of its `kind` ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
