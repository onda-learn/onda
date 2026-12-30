---
title: "public.lesson_passages"
type: data-model
status: draft
created: 2026-12-22
updated: 2026-12-30
related: [README.md, lessons.md, lesson-activities.md, ../../adr/0007-document-ingestion.md, ../../adr/0008-model-classes.md, ../../adr/0051-lesson-references.md, ../../features/companion.md]
tags: [data-model, search, embeddings, lessons]
---

# `public.lesson_passages`

One searchable piece of a published lesson's text. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `lesson_id` | `uuid` | FK to `public.lessons`. |
| `activity_id` | `uuid` | _Nullable._ FK to `public.lesson_activities`. The Video or Slides a transcript or slide piece comes from. |
| `kind` | `text` | `text` + `CHECK`: `summary`, `transcript`, `slide`, `reference`. |
| `position` | `integer` | Order within the lesson, from 1. |
| `start_seconds` | `numeric` | _Nullable._ Where a transcript piece starts in its video. |
| `text` | `text` | The piece as a learner could read it. |
| `search_text` | `tsvector` | System-generated from `text`, without accents, for text search. |
| `embedding` | `vector` | The vector of `text`. |
| `embedding_model` | `text` | Embedding. The model that made the vector. |
| `created_at` | `timestamptz` | When the server stored the piece. |

## Constraints

- `unique (lesson_id, position)`.
- `activity_id` is set exactly when `kind` is `transcript` or `slide`.
- `start_seconds` is set exactly when `kind = 'transcript'`.
- `(activity_id, lesson_id)` references one row of `public.lesson_activities`.
- `text` holds 1 to 2,000 characters.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Server | When it indexes a published lesson. |
| **Read** | Member | When the lesson is published and not deleted. Admins read the same rows. |
| **Update** | Never | The server replaces a lesson's pieces as a whole. |
| **Delete** | Server | Hard delete, when it replaces a lesson's pieces. The rows are derived and no record points at them. |

## Search

`public.search_lesson_passages(query_text, query_embedding, query_model, match_count)` returns the pieces that fit a question best.

- It runs with the caller's rights, so a caller gets only the pieces they may read.
- Only pieces whose `embedding_model` equals `query_model` take part. A lesson not yet indexed again after a change of model is missing.
- It ranks twice, by vector distance and by shared words, then merges both with reciprocal rank fusion ([ADR-0007](../../adr/0007-document-ingestion.md)). Each ranking holds its 30 best pieces.
- Text search lowercases, removes accents and uses no stemming, so Vietnamese typed without accents matches.
- It returns `id`, `lesson_id`, `activity_id`, `kind`, `position`, `start_seconds`, `text` and `score`, best first. `match_count` is 1 to 30.

## Notes

- A `summary` piece holds the lesson's title and goal. A `transcript` piece holds consecutive passages of one Video's transcript. A `slide` piece holds the text of one slide, one value to a line, with no start. A slide's image and its description are not part of it.
- A `reference` piece holds the title of one [reference](lesson-sources.md) and a part of its text ([ADR-0051](../../adr/0051-lesson-references.md)).
- A lesson has one `slide` piece for each slide of each Slides activity.
- No piece holds an answer key, an explanation, a question's choices, an author's note or a source document.
- One function searches the pieces by meaning and by words and merges both rankings. It runs with the caller's rights ([ADR-0007](../../adr/0007-document-ingestion.md)).
- The search compares vectors exactly, with no approximate index ([ADR-0007](../../adr/0007-document-ingestion.md)).
