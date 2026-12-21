---
title: "Data Models — public schema"
type: index
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [../README.md, ../../adr/0003-file-storage.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0016-json-for-kind-content.md]
tags: [index, data-model, schema, public]
---

# `public` schema

The `public` schema holds every Onda table: members, lessons, files and learning records. **Designed, not yet built.**

## Tables

A table gets its own page when its fields are designed.

| Table | Status | A row is | Read by | Written by |
| :--- | :--- | :--- | :--- | :--- |
| `members` | Draft | One person with an account. | That member | That member, for their own names and language. The operator, for status and admin right. |
| `lessons` | Draft | One lesson with one learning goal. | Admins. Members, once it is published. | Admins, while it is a draft |
| `lesson_activities` | Draft | One step of a lesson, a Video or a Quiz. | As its lesson | As its lesson |
| `quiz_questions` | Draft | One question of a Quiz activity. | As its lesson | As its lesson |
| `quiz_question_keys` | Draft | The answer key of one question. | Admins | As its lesson |
| `lesson_sources` | Draft | One document or note kept with a lesson. | Admins | As its lesson |
| `files` | Draft | One object in storage. | Admins | Server |
| `question_attempts` | Draft | One answer that a member submitted to a question. | That member | Server |
| `activity_progress` | Draft | One activity that a member completed. | That member | Server |

Status is `Draft`, `Designed` or `Built`, as the [global index](../README.md#schemas) defines.

## Relationships

```mermaid
erDiagram
  members ||--o{ lessons : "created by"
  lessons ||--|{ lesson_activities : "orders"
  lesson_activities ||--o{ quiz_questions : "quiz holds"
  quiz_questions ||--|| quiz_question_keys : "answered by"
  lesson_activities }o--o| files : "video plays"
  lessons ||--o{ lesson_sources : "keeps"
  lesson_sources }o--o| files : "document stores"
  members ||--o{ question_attempts : "owns"
  quiz_questions ||--o{ question_attempts : "answered in"
  members ||--o{ activity_progress : "owns"
  lesson_activities ||--o{ activity_progress : "completed in"
```

## Shared rules

- Every table follows the [rules for every table](../README.md#rules-for-every-table).
- Every read rule checks that the caller is an active member ([ADR-0010](../../adr/0010-member-rights.md)).
- A lesson owns its activities, questions, answer keys and sources. One version number on the lesson guards them all ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- A row whose fields depend on its `kind` keeps them in one `jsonb` column ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- A row that only one member may read carries that member's id.
- Only the server writes `question_attempts`, `activity_progress` and `files` ([ADR-0011](../../adr/0011-database-clients.md), [ADR-0003](../../adr/0003-file-storage.md)).
- The system stores no saved position, lesson completion or review list. Each one is read from `activity_progress` and `question_attempts`.
