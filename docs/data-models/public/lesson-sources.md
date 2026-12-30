---
title: "public.lesson_sources"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-30
related: [README.md, lessons.md, files.md, ../../adr/0007-document-ingestion.md, ../../adr/0016-json-for-kind-content.md, ../../adr/0051-lesson-references.md, ../../features/lesson-media.md]
tags: [data-model, lessons, sources, notes]
---

# `public.lesson_sources`

One document, note or reference kept with a lesson. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `kind` | `text` | `text` + `CHECK`: `document`, `note`, `reference`. |
| `file_id` | `uuid` | _Nullable._ FK to `public.files`. The uploaded document. |
| `content` | `jsonb` | Kind-specific content. Default `{}`. Shape below. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. |

## `content` shape

| `kind` | Field | Value |
| :--- | :--- | :--- |
| `document` | None | The object is empty. |
| `note` | `text` | The note as the author gave it. |
| `reference` | `title` | What the reference is about. 1 to 120 characters. |
| `reference` | `text` | The text that the companion reads. 1 to 30,000 characters. |
| `reference` | `position` | Place among the references of the lesson, from 1. |

## Constraints

- `file_id` is set exactly when `kind` is `document`.
- `kind` never changes after creation.
- `content` is a JSON object of at most 256 KiB.
- The database checks the shape and the lengths of a `reference`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Creator | The creator of the lesson, while it is a draft. |
| **Read** | Creator, Admin | The creator of the lesson, in every status. An admin, once the lesson is shared or published, or is a submitted update. |
| **Read** | Member | A `reference` only, when the lesson is shared or published, not deleted, and the member may read it. |
| **Update** | Creator | The creator of the lesson, while it is a draft. |
| **Delete** | Creator | Hard delete, while the lesson is a draft. No record points at a part of a draft. |

## Notes

- A lesson can hold several rows of each kind. The server caps the number of notes and references.
- The file of a document is verified and has the purpose `source_document`.
- A source is no learner step. It has no position among the activities ([lesson media](../../features/lesson-media.md#notes)).
- A reference reaches learners through the companion ([ADR-0051](../../adr/0051-lesson-references.md)). A note and a document never do.
