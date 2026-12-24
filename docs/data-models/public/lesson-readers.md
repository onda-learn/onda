---
title: "public.lesson_readers"
type: data-model
status: draft
created: 2026-12-24
updated: 2026-12-24
related: [README.md, lessons.md, members.md, ../../adr/0044-member-courses-and-lesson-readers.md, ../../features/lesson-publication.md]
tags: [data-model, lessons, sharing, access]
---

# `public.lesson_readers`

One member who accepted the share of one lesson. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `member_id` | `uuid` | FK to `public.members`. |
| `created_at` | `timestamptz` | When the member accepted. |

## Constraints

- `unique (lesson_id, member_id)`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Member, Admin | A member only through [`public.accept_lesson_share`](lessons.md#functions), for themself. An admin's [approval of a course](courses.md#functions) adds rows for its members. |
| **Read** | Member | Their own rows. |
| **Update** | Never | Append-only. |
| **Delete** | Never | Append-only. |

## Notes

- A row grants the read of its lesson while the lesson is `shared` ([lessons](lessons.md#reading-a-lesson)).
- A row has no effect once the lesson is published.
- An index on `member_id` serves the read of a shared lesson.
