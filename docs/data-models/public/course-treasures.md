---
title: "public.course_treasures"
type: data-model
status: draft
created: 2026-12-25
updated: 2027-01-01
related: [README.md, ../../adr/0053-member-ocean-functions.md, members.md, courses.md, activity-progress.md, ../../features/my-ocean.md]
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
| **Read** | Active member | Own rows only. Only the functions below return revealed items. |
| **Update** | Server | Set the caller's first opening time once through `open_course_treasure`. |
| **Delete** | Never | Permanent record. |

## Functions

| Function | Returns | Caller |
| :--- | :--- | :--- |
| `my_course_treasures` | The caller's treasures, with the course where they can still read it | Active member |
| `open_course_treasure` | The item, after setting its first opening time | The learner |
| `member_list` | Each active member with a name: place, id, name, avatar and the 16 newest opened items | Active member |
| `member_ocean` | One active member: name, avatar, the number of finished lessons and every opened item | Active member |

## Notes

`member_list` and `member_ocean` return no date, no course and no unopened treasure ([ADR-0053](../../adr/0053-member-ocean-functions.md)).

`my_course_treasures` returns the course id and title only for a published course the caller can still read. The chest id stays available after access ends.
