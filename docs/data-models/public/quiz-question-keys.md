---
title: "public.quiz_question_keys"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-22
related: [README.md, quiz-questions.md, ../../adr/0011-database-clients.md, ../../adr/0016-json-for-kind-content.md, ../../features/lesson-activities.md]
tags: [data-model, quiz, answer-key]
---

# `public.quiz_question_keys`

The answer key of one question. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `question_id` | `uuid` | Primary key. FK to `public.quiz_questions`. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of that question. |
| `key` | `jsonb` | The correct answer and the explanations. Shape below. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## `key` shape

The shape follows the `kind` of the question.

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `single_choice` | `correct_choice_id` | The `id` of the correct choice. |
| `single_choice` | `explanations` | An object from choice `id` to explanation text. |

## Constraints

- `(question_id, lesson_id)` references one row of `public.quiz_questions`. Deleting the question deletes its key.
- `key` is a JSON object of at most 32 KiB.

## CRUD permissions

Profile `admin-only`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Per profile. |
| **Read** | Admin | Per profile. |
| **Update** | Admin | Per profile. |
| **Delete** | Admin | Hard delete with its question, while the lesson is a draft. |

## Notes

- A member never reads this table. The server reads one key to score an answer ([ADR-0011](../../adr/0011-database-clients.md)).
- The server checks at publication that each question has a key and one correct choice ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
