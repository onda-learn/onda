---
title: "public.lesson_activities"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-31
related: [README.md, lessons.md, files.md, quiz-questions.md, lesson-captions.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0013-video-playback.md, ../../adr/0016-json-for-kind-content.md, ../../features/lesson-activities.md, ../../features/lesson-media.md]
tags: [data-model, lessons, activities, video]
---

# `public.lesson_activities`

One step of a lesson: a Video, Slides or a Quiz. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `kind` | `text` | `text` + `CHECK`: `video`, `slides`, `quiz`. |
| `position` | `integer` | Order within the lesson, lowest first. |
| `title` | `text` | _Nullable._ What the activity is called. |
| `description` | `text` | _Nullable._ What the activity covers. |
| `is_optional` | `boolean` | Default `false`. The lesson can be complete without this activity. |
| `file_id` | `uuid` | _Nullable._ FK to `public.files`. The uploaded video. |
| `content` | `jsonb` | Kind-specific content. Default `{}`. Shape below. |
| `transcript` | `jsonb` | _Nullable._ What a Video says, in time-marked passages. Shape below. |
| `retired_at` | `timestamptz` | _Nullable._ When an update of the lesson replaced or removed this activity. |
| `created_at`, `updated_at` | Multiple | Audit fields. |

## `content` shape

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `video` | `source` | `link` or `upload`. |
| `video` | `url` | The HTTPS URL. Present only when `source` is `link`. |
| `video` | `provider` | `youtube`, `vimeo`, `mp4` or `hls`. Present only when `source` is `link`. |
| `quiz` | `questions_shown` | _Optional._ How many questions one visit asks. An integer from 1 to 20. Absent means 1. |
| `slides` | `slides` | An ordered array of 1 to 10 slides. Shape below. |

## Slide shape

Every text value is plain text. A slide holds only the fields of its layout, plus `id` and an optional `image`.

| Field | Layouts | Value |
| :--- | :--- | :--- |
| `id` | All | A UUID, stable when the slides are reordered. |
| `layout` | All | `title`, `points`, `image`, `quote`, `comparison` or `steps`. |
| `title` | `title`, `points`, `steps`: required. `image`, `comparison`: optional. | At most 80 characters. |
| `subtitle` | `title`: optional. | At most 160 characters. |
| `points` | `points`: required. | 1 to 5 texts of at most 140 characters. |
| `steps` | `steps`: required. | 2 to 5 texts of at most 140 characters. |
| `quote` | `quote`: required. | At most 280 characters. |
| `attribution` | `quote`: optional. | At most 80 characters. |
| `left`, `right` | `comparison`: required. | Each an object with `label`, at most 40 characters, and `points`, 1 to 4 texts of at most 140 characters. |
| `caption` | `image`: optional. | At most 140 characters. |
| `image` | `image`: required. Others: optional. | An object with `file_id`, the id of a row of `public.files`, and `alt`, a description of 1 to 200 characters. |

## `transcript` shape

An ordered array of passages.

| Field | Value |
| :--- | :--- |
| `start` | Seconds from the start of the video, as a number. |
| `text` | What is said from that moment until the next passage. |

## Constraints

- `transcript` is set only when `kind` is `video`. It is a JSON array of at most 256 KiB, and its `start` values are at least 0 and rise.
- `unique (lesson_id, position)` among the rows that are not retired, checked at the end of the write.
- `position` is at least 1.
- `kind` never changes after creation.
- `title` is at most 80 characters and `description` at most 200. Neither is blank.
- `file_id` is set only when `kind` is `video`.
- `content` is a JSON object of at most 16 KiB.
- `transcript` and `file_id` stay `NULL` when `kind` is `slides`.
- A member writes a file id, in `file_id` or in a slide's `image`, only when a lesson of theirs already holds that file, or when they sent it and Onda verified it with the purpose of its place. A trigger refuses any other with `ON031`.
- `(id, lesson_id)` is unique, so a child row can reference the activity and its lesson together.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Member | As the lesson, while `retired_at` is empty. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. The questions and caption tracks of a deleted activity go with it. |

## Notes

- A retired row stays for the learning records that point at it ([ADR-0050](../../adr/0050-lesson-updates.md)).
- The server validates `content` against the schema of its `kind` ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- `file_id` is set only when `source` is `upload`. It can be empty while the lesson is a draft.
- The server checks before a lesson is shared that `file_id` is set for `upload`.
- A reorder changes `position` only. The `id` stays ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- `transcript` is also the captions in the lesson's language. The other languages are rows of [`lesson_captions`](lesson-captions.md) ([ADR-0038](../../adr/0038-video-captions.md)).
- The questions of a Quiz are rows of [`quiz_questions`](quiz-questions.md).
- The server checks that each `image.file_id` names a verified file with the purpose `slide_image`. No foreign key guards it.
- A slide's text is shown as text. No value is read as HTML or Markdown.
- The allowed link sources are in [ADR-0013](../../adr/0013-video-playback.md).
