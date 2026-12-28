---
title: "public.lesson_flashcards"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-28
related: [README.md, lessons.md, review-items.md, ../../adr/0012-lesson-version-and-lock.md, ../../features/daily-review.md]
tags: [data-model, flashcards, review]
---

# `public.lesson_flashcards`

One flashcard of a lesson. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson that owns the card. |
| `position` | `integer` | Order within the lesson, lowest first. |
| `front` | `text` | What the learner reads first. |
| `back` | `text` | What the learner sees after turning the card. |
| `retired_at` | `timestamptz` | _Nullable._ When an update of the lesson replaced or removed this card. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `unique (lesson_id, position)` among the rows that are not retired, checked at the end of the write.
- `position` is at least 1.
- `front` holds 1 to 200 characters. `back` holds 1 to 500.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Member | As the lesson, while `retired_at` is empty. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. |

## Notes

- A retired row stays for the learning records that point at it ([ADR-0050](../../adr/0050-lesson-updates.md)).
- A lesson needs no flashcard ([daily review](../../features/daily-review.md)).
- The lesson's version number guards its flashcards ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
