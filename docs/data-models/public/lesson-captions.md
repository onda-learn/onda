---
title: "public.lesson_captions"
type: data-model
status: draft
created: 2026-12-23
updated: 2026-12-23
related: [README.md, lessons.md, lesson-activities.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0037-video-captions.md, ../../features/lesson-media.md]
tags: [data-model, video, captions, language]
---

# `public.lesson_captions`

The captions of one Video in one added language. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `activity_id` | `uuid` | FK to `public.lesson_activities`. The Video. |
| `lesson_id` | `uuid` | FK to `public.lessons`. The lesson of that Video. |
| `language` | `text` | Language of the captions, as a language tag such as `vi` or `en`. |
| `passages` | `jsonb` | An ordered array in the [`transcript` shape](lesson-activities.md#transcript-shape). |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## Constraints

- `unique (activity_id, language)`, whatever the case of the tag.
- `language` matches a language tag.
- `language` differs from the lesson's `content_language`, whatever the case. A change of `content_language` to the language of a track is refused.
- `passages` holds at least one passage and follows the constraints of `transcript`: at most 256 KiB, with `start` values that are at least 0 and rise.
- `(activity_id, lesson_id)` references one row of `public.lesson_activities`. Deleting the activity deletes its tracks.
- The activity's `kind` is `video`.
- The lesson is a draft when a track is created or changed, whoever writes it.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Member | As the lesson. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. |

## Notes

- The captions in the lesson's own language are the Video's `transcript` ([ADR-0037](../../adr/0037-video-captions.md)).
- The lesson's version number guards its caption tracks ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
