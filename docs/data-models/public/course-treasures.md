---
title: "public.course_treasures"
type: data-model
status: draft
created: 2026-12-25
updated: 2026-12-25
related: [README.md, members.md, courses.md, activity-progress.md, ../../features/my-ocean.md]
tags: [data-model, learning, rewards]
---

# `public.course_treasures`

One [treasure](../../features/my-ocean.md#course-treasures) reserved for a learner. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The learner. |
| `course_id` | `uuid` | FK to `public.courses`. The finished course. |
| `item` | `integer` | Permanent catalog number from 1 to 36. |
| `cycle` | `integer` | Collection cycle, starting at 1. |
| `created_at` | `timestamptz` | When Onda reserved the treasure. |
| `opened_at` | `timestamptz` | _Nullable._ When the learner first opened the chest. |

## Constraints

- Unique on `(member_id, course_id)`.
- Unique on `(member_id, cycle, item)`.
- A course edit or soft deletion leaves the row intact.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | On completion through progress, course edits or access changes. Also at upgrade or on recovery. |
| **Read** | Active member | Own rows only. Only the collection function returns course details and revealed items. |
| **Update** | Server | Set the caller's first opening time once through `open_course_treasure`. |
| **Delete** | Never | Permanent record. |

## Notes

`my_course_treasures` returns the course id and title only for a published course the caller can still read. The chest id stays available after access ends.
