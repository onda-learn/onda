---
title: "public.lesson_sources"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-24
related: [README.md, lessons.md, files.md, ../../adr/0007-document-ingestion.md, ../../adr/0016-json-for-kind-content.md, ../../features/lesson-media.md]
tags: [data-model, lessons, sources, notes]
---

# `public.lesson_sources`

One document or note kept with a lesson. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `kind` | `text` | `text` + `CHECK`: `document`, `note`. |
| `file_id` | `uuid` | _Nullable._ FK to `public.files`. The uploaded document. |
| `content` | `jsonb` | Kind-specific content. Default `{}`. Shape below. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. |

## `content` shape

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `document` | None | The object is empty. |
| `note` | `text` | The note as the author gave it. |

## Constraints

- `file_id` is set exactly when `kind` is `document`.
- `kind` never changes after creation.
- `content` is a JSON object of at most 256 KiB.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Admin | The creator of the lesson, in every status. An admin, once the lesson is shared or published, or is a submitted update. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. |

## Notes

- A lesson can hold several documents and several notes.
- The file of a document is verified and has the purpose `source_document`.
- A source is no learner step. It has no position among the activities ([lesson media](../../features/lesson-media.md#notes)).
- v0.1 only stores a source. Later use is in [ADR-0007](../../adr/0007-document-ingestion.md).
