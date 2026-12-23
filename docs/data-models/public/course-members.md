---
title: "public.course_members"
type: data-model
status: draft
created: 2026-12-23
updated: 2026-12-23
related: [README.md, courses.md, members.md, lessons.md, ../../adr/0040-course-gate.md, ../../adr/0017-soft-delete.md, ../../features/courses.md]
tags: [data-model, courses, access]
---

# `public.course_members`

One member added to one course. **Designed, not yet built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `course_id` | `uuid` | FK to `public.courses`. |
| `member_id` | `uuid` | FK to `public.members`. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. |

## Constraints

- `unique (course_id, member_id)` among rows that are not deleted.
- `course_id` and `member_id` never change.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Any admin, for any course. |
| **Read** | Admin, Member | An admin reads every row. A member reads their own rows of courses they may read. No read returns a deleted row. |
| **Update** | Admin | Only to soft-delete the row. |
| **Delete** | Admin | Soft delete only. |

## Notes

- A row grants the read of a course whose `audience` is `invited`. On any course it puts the course among the member's courses ([courses](../../features/courses.md)).
- Adding a removed member again creates a new row.
- An index on `member_id` serves the member's own courses and the [course gate](../../adr/0040-course-gate.md).
