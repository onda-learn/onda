---
title: "public.lecture_lessons"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, courses.md, lectures.md, lessons.md, ../../features/courses.md]
tags: [data-model, courses, lectures, lessons]
---

# `public.lecture_lessons`

One lesson placed in a lecture. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lecture_id` | `uuid` | FK to `public.lectures`. |
| `course_id` | `uuid` | FK to `public.courses`. The course of that lecture. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `position` | `integer` | Order within the lecture, lowest first. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `unique (lecture_id, position)`, checked at the end of the write.
- `unique (course_id, lesson_id)`.
- `(lecture_id, course_id)` references one row of `public.lectures`.
- `position` is at least 1.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Any admin. |
| **Read** | Admin, Member | Whoever may read the course. A member reads a placement only when its lesson is published and not deleted. |
| **Update** | Admin | At any time. |
| **Delete** | Admin | Hard delete. The lesson stays. |

## Notes

- The row references a lesson and copies nothing from it.
- A member sees a placed lesson only when the lesson itself is published and not deleted.
- A lesson can be placed in several courses.
