---
title: "public.lecture_lessons"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-31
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
| **Create** | Course owner, Admin | The lesson is published, or is a shared lesson that the course's owner wrote. It is not deleted. |
| **Read** | Course owner, Admin, Member | The owner and an admin read every placement of a course they may read. A member who may read the course reads a placement when its lesson is not deleted and is published. A [course member](course-members.md) of a course for invited members also reads the placement of a shared lesson. |
| **Update** | Course owner, Admin | At any time. A new `lesson_id` meets the rule of Create. |
| **Delete** | Course owner, Admin | Hard delete. The lesson stays. |

## Notes

- The row references a lesson and copies nothing from it.
- A lesson can be placed in several courses.
