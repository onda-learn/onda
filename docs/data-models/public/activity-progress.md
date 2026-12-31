---
title: "public.activity_progress"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-31
related: [README.md, lesson-activities.md, members.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0013-video-playback.md, ../../adr/0050-lesson-updates.md, ../../features/learning-progress.md]
tags: [data-model, learning, progress]
---

# `public.activity_progress`

One activity that a member completed. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `member_id` | `uuid` | FK to `public.members`. The member who completed the activity. |
| `activity_id` | `uuid` | FK to `public.lesson_activities`. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of that activity. |
| `edition` | `integer` | Default `1`. The [edition](lessons.md) of the lesson when the member last completed the activity. |
| `created_at` | `timestamptz` | When the member first completed the activity. |

## Constraints

- `unique (member_id, activity_id)`.
- `(activity_id, lesson_id)` references one row of `public.lesson_activities`.
- The lesson is shared or published when the server stores the row.

## CRUD permissions

Profile `self-read/server-write`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | Per profile. |
| **Read** | Member | Per profile. |
| **Update** | Server | `edition` only, when the member completes the activity again. |
| **Delete** | Never | Append-only. |

## Notes

- A row exists only for a completed activity. A second completion raises `edition` and changes nothing else.
- The [progress rules](../../features/learning-progress.md#when-an-activity-counts-as-complete) say when an activity is complete.
- The saved position of a member in a lesson is the activity after the furthest completed one.
- A lesson is complete for a member when each of its required activities that is not retired has a row.
- Applying an update adds a row for each required activity without one to a member who had finished the lesson. It takes the date they finished the lesson and the edition of their last row ([ADR-0050](../../adr/0050-lesson-updates.md)).
- The version that a member finished is the highest `edition` of their rows for the lesson.
- The count functions of [a lesson](lessons.md#functions) and of [a course](courses.md#functions) count these rows for the author and the owner. They return no row and no member.
- [My Ocean](../../features/my-ocean.md) derives stars and corals from these rows. No table stores a total of stars. A fixed reward schedule would need one. A member reads their own rows even after a lesson is removed.
- The browser reports a finished video. The server stores it as progress, never as a score ([ADR-0013](../../adr/0013-video-playback.md)).
