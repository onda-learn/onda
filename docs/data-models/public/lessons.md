---
title: "public.lessons"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-22
related: [README.md, lesson-activities.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0017-soft-delete.md, ../../adr/0005-language-and-time.md, ../../features/lesson-publication.md, ../../workflows/publish-lesson.md]
tags: [data-model, lessons, publication]
---

# `public.lessons`

One lesson with one learning goal. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `title` | `text` | _Nullable._ The lesson title. |
| `goal` | `text` | _Nullable._ The one learning goal. |
| `content_language` | `text` | Language of the lesson content, as a language tag such as `vi` or `en`. An admin can change it while the lesson is a draft. |
| `status` | `text` | `text` + `CHECK`: `draft`, `published`. Default `draft`. See [Publish a lesson](../../workflows/publish-lesson.md). |
| `version` | `integer` | Default `1`. Each save raises it by one. The database stores the value it is given and does not raise or compare it. |
| `published_at`, `published_by` | Multiple | _Nullable._ The moment of publication and the admin who published. `published_by` is a FK to `public.members`. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. `created_by` is a FK to `public.members`. |

## Constraints

- `title` is at most 120 characters. `goal` is at most 500 characters.
- A `published` lesson has a non-blank `title` and a non-blank `goal`.
- `published_at` and `published_by` are set exactly when `status` is `published`.
- `version` is at least 1.
- `content_language` matches a language tag.
- `status` never returns from `published` to `draft`.

## CRUD permissions

Profile `lesson-content`.

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Admin | Per profile. |
| **Read** | Admin, Member | Per profile. No read returns a deleted lesson. |
| **Update** | Admin | Per profile. The write names the `version` it read. The publishing write changes only `status`, `published_at`, `published_by` and `version`. |
| **Delete** | Admin | Soft delete only, for a draft or a published lesson. |

## Notes

- `version` covers the lesson and all its parts ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- A published lesson never changes, except for its soft-delete trio ([ADR-0017](../../adr/0017-soft-delete.md)).
- The parts of a deleted lesson stay as rows. The lesson's flag hides them.
- The write that deletes a lesson is the last one that can see it.
- The attempts and progress of a deleted lesson stay.
- `content_language` is separate from a member's interface language ([ADR-0005](../../adr/0005-language-and-time.md)).
