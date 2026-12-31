---
title: "public.lectures"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-31
related: [README.md, courses.md, lecture-lessons.md, ../../features/courses.md]
tags: [data-model, courses, lectures]
---

# `public.lectures`

One ordered section of a course. **Built.**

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
| **Create** | Course owner, Admin | The owner for their own course. An admin for any course. |
| **Read** | Course owner, Admin, Member | Whoever may read the course. |
| **Update** | Course owner, Admin | At any time. |
| **Delete** | Course owner, Admin | Hard delete. Its lesson placements go with it. |

## Notes

- `public.arrange_course(course, lectures)` replaces every lecture and placement of a course in one write, as the course's owner or an admin. A kept lecture keeps its `id`, and a kept lesson keeps its placement row.
- It refuses anyone else with `ON030`. It refuses a lesson that the course may not hold, or one named twice, with `ON032` and the lesson's id in the detail. The former arrangement then stays.
- A lecture holds no content. It groups lesson placements.
- No learning record points at a lecture.
