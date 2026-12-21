---
title: "public.lectures"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, courses.md, lecture-lessons.md, ../../features/courses.md]
tags: [data-model, courses, lectures]
---

# `public.lectures`

One ordered section of a course. **Designed, not yet built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `course_id` | `uuid` | FK to `public.courses`. |
| `title` | `text` | The lecture title. |
| `position` | `integer` | Order within the course, lowest first. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `unique (course_id, position)`, checked at the end of the write.
- `position` is at least 1.
- `title` is 1 to 120 characters.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | In Studio, in the first release. |
| **Read** | Admin, Member | Whoever may read the course. |
| **Update** | Admin | At any time. |
| **Delete** | Admin | Hard delete. Its lesson placements go with it. |

## Notes

- A lecture holds no content. It groups lesson placements.
- No learning record points at a lecture.
