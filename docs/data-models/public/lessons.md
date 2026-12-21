---
title: "public.lessons"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lesson-activities.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0017-soft-delete.md, ../../adr/0019-studio-authoring.md, ../../adr/0005-language-and-time.md, ../../features/lesson-publication.md, ../../workflows/publish-lesson.md]
tags: [data-model, lessons, publication]
---

# `public.lessons`

One lesson with one learning goal. **Designed, not yet built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `title` | `text` | _Nullable._ The lesson title. |
| `goal` | `text` | _Nullable._ The one learning goal. |
| `content_language` | `text` | Language of the lesson content, as a language tag. Set at creation. |
| `status` | `text` | `text` + `CHECK`: `draft`, `published`. Default `draft`. See [Publish a lesson](../../workflows/publish-lesson.md). |
| `version` | `integer` | Default `1`. The system raises it on each change to the lesson or its parts. |
| `published_at`, `published_by` | Multiple | _Nullable._ The moment of publication and the admin who published. `published_by` is `NULL` for a publication from Studio. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. |

## Constraints

- `title` is at most 120 characters. `goal` is at most 500 characters.
- A `published` lesson has a non-blank `title` and a non-blank `goal`.
- `published_at` is set exactly when `status` is `published`. `published_by` is set only then.
- `status` becomes `published` only through the publication function. The database refuses a direct edit.
- `version` is at least 1.
- `status` never returns from `published` to `draft`.

## CRUD permissions

Profile `lesson-content`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Per profile. |
| **Read** | Admin, Member | Per profile. No read returns a deleted lesson. |
| **Update** | Admin | Per profile. The write names the `version` it read. Publication per workflow. |
| **Delete** | Admin | Soft delete only, for a draft or a published lesson. |

## Notes

- `version` covers the lesson and all its parts ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- A published lesson never changes, except for its soft-delete trio ([ADR-0017](../../adr/0017-soft-delete.md)). The database refuses the change for every role ([ADR-0019](../../adr/0019-studio-authoring.md)).
- The parts of a deleted lesson stay as rows. The lesson's flag hides them.
- The attempts and progress of a deleted lesson stay.
- `content_language` is separate from a member's interface language ([ADR-0005](../../adr/0005-language-and-time.md)).
