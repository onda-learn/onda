---
title: "public.courses"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lectures.md, lecture-lessons.md, ../../adr/0017-soft-delete.md, ../../features/courses.md]
tags: [data-model, courses]
---

# `public.courses`

One ordered path through existing lessons. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `title` | `text` | The course title. |
| `description` | `text` | _Nullable._ A short text about the course. |
| `status` | `text` | `text` + `CHECK`: `draft`, `published`. Default `draft`. |
| `theme` | `text` | `text` + `CHECK`: `islands`, `mountains`, `space`. Default `space`. The artwork of the course map. |
| `published_at` | `timestamptz` | _Nullable._ When the course was published. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. |

## Constraints

- `title` is 1 to 120 characters. `description` is at most 500 characters.
- `theme` changes artwork only. It never changes order or progress.
- `published_at` is set exactly when `status` is `published`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Any admin. |
| **Read** | Admin, Member | An admin reads every course. A member reads a published course. No read returns a deleted course. |
| **Update** | Admin | At any time, draft or published. |
| **Delete** | Admin | Soft delete only. |

## Notes

- A course holds no lesson content. Its lectures reference lessons ([courses](../../features/courses.md)).
- A published course has no lock. Only lessons are locked.
- The write that deletes a course is the last one that can see it.
- The system sets `published_at` when `status` becomes `published`.
