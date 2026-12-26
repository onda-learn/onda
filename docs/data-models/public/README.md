---
title: "Data Models — public schema"
type: index
status: draft
created: 2026-12-21
updated: 2026-12-26
related: [../README.md, ../../adr/0003-file-storage.md, ../../adr/0010-member-rights.md, ../../adr/0011-database-clients.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0016-json-for-kind-content.md, ../../adr/0017-soft-delete.md]
tags: [index, data-model, schema, public]
---

# `public` schema

The `public` schema holds every Onda table: members, lessons, courses, files and learning records. **Built.**

## Tables

| Table | Status | A row is | Read by | Written by |
| :--- | :--- | :--- | :--- | :--- |
| [`members`](members.md) | Built | One person with an account. | That member | That member, for their own names, language and avatar. The operator, for status and admin right. |
| [`signup_domains`](signup-domains.md) | Built | One email domain that may sign up. | Server | The operator |
| [`signup_requests`](signup-requests.md) | Built | The last accepted sign-up request of one email address. | Server | Server |
| [`agent_pairings`](agent-pairings.md) | Built | One request of an outside tool to act as a member. | Server | Server |
| [`lessons`](lessons.md) | Built | One lesson with one learning goal. | Its creator. Every member, once it is published. Its readers and course members, once it is shared. | Its creator, while it is a draft. An admin publishes or declines it. |
| [`lesson_readers`](lesson-readers.md) | Built | One member who accepted the share of one lesson. | That member | That member, through a function |
| [`lesson_activities`](lesson-activities.md) | Built | One step of a lesson: a Video, Slides or a Quiz. | As its lesson | As its lesson |
| [`lesson_captions`](lesson-captions.md) | Built | The captions of one Video in one added language. | As its lesson | As its lesson |
| [`quiz_questions`](quiz-questions.md) | Built | One question of a Quiz activity. | As its lesson | As its lesson |
| [`quiz_question_keys`](quiz-question-keys.md) | Built | The answer key of one question. | Its lesson's creator. Admins, once it is shared. | As its lesson |
| [`lesson_sources`](lesson-sources.md) | Built | One document or note kept with a lesson. | Its creator. Admins once shared | As its lesson |
| [`files`](files.md) | Built | One object in storage. | Admins | Server |
| [`courses`](courses.md) | Built | One ordered path through existing lessons. | Its owner. Admins. Members, once it is published and open to them. | Its owner. An admin opens it to everyone or disables it. |
| [`course_members`](course-members.md) | Built | One member added to one course. | The course owner. Admins. That member. | The course owner. That member, through a function |
| [`lectures`](lectures.md) | Built | One ordered section of a course. | As its course | The course owner |
| [`lecture_lessons`](lecture-lessons.md) | Built | One lesson placed in a lecture. | As its course | The course owner |
| [`question_attempts`](question-attempts.md) | Built | One answer that a member submitted to a question. | That member | Server |
| [`activity_progress`](activity-progress.md) | Built | One activity that a member completed. | That member | Server |
| [`course_treasures`](course-treasures.md) | Built | One reserved course treasure. | That member | Server |
| [`lesson_flashcards`](lesson-flashcards.md) | Built | One flashcard of a lesson. | As its lesson | As its lesson |
| [`review_items`](review-items.md) | Built | One question or flashcard in one member's review, with its schedule. | That member | Server |
| [`review_ratings`](review-ratings.md) | Built | One rating that a member gave a review item. | That member | Server |
| [`agent_conversations`](agent-conversations.md) | Built | One thread between a member and an agent. | That member | Server |
| [`agent_messages`](agent-messages.md) | Built | One finished message of a conversation. | That member | Server |
| [`agent_runs`](agent-runs.md) | Built | One execution of an agent for one member message. | That member | Server |
| [`agent_run_steps`](agent-run-steps.md) | Built | One recorded step of a run. | The operator | Server |
| [`lesson_passages`](lesson-passages.md) | Built | One searchable piece of a published lesson's text. | Members, once the lesson is published | Server |
| [`companion_memories`](companion-memories.md) | Built | One lasting thing that Mây remembers about a member. | That member | That member |
| [`companion_journal_entries`](companion-journal-entries.md) | Built | Mây's short account of one member's conversations on one day. | That member | That member |

Status is `Draft`, `Designed` or `Built`, as the [global index](../README.md#schemas) defines.

## Relationships

```mermaid
erDiagram
  members ||--o{ agent_pairings : "answers"
  members ||--o{ lessons : "created by"
  members ||--o{ courses : "owns"
  lessons ||--o{ lesson_readers : "opens to"
  members ||--o{ lesson_readers : "accepted as"
  lessons ||--|{ lesson_activities : "orders"
  lesson_activities ||--o{ quiz_questions : "quiz holds"
  lesson_activities ||--o{ lesson_captions : "captioned by"
  quiz_questions ||--|| quiz_question_keys : "answered by"
  lesson_activities }o--o| files : "video plays"
  lessons ||--o{ lesson_sources : "keeps"
  lesson_sources }o--o| files : "document stores"
  courses ||--o{ lectures : "orders"
  courses ||--o{ course_members : "admits"
  members ||--o{ course_members : "added in"
  courses }o--o| files : "cover shows"
  lectures ||--o{ lecture_lessons : "orders"
  lessons ||--o{ lecture_lessons : "placed in"
  members ||--o{ question_attempts : "owns"
  quiz_questions ||--o{ question_attempts : "answered in"
  members ||--o{ course_treasures : "earns"
  courses ||--o{ course_treasures : "awards"
  members ||--o{ activity_progress : "owns"
  lesson_activities ||--o{ activity_progress : "completed in"
  lessons ||--o{ lesson_flashcards : "keeps"
  members ||--o{ review_items : "owns"
  quiz_questions ||--o{ review_items : "reviewed as"
  lesson_flashcards ||--o{ review_items : "reviewed as"
  review_items ||--o{ review_ratings : "rated in"
  question_attempts ||--o| review_ratings : "scored for"
  members ||--o{ agent_conversations : "owns"
  lessons ||--o{ agent_conversations : "about"
  agent_conversations ||--o{ agent_messages : "holds"
  agent_conversations ||--o{ agent_runs : "runs"
  agent_runs ||--o{ agent_messages : "writes"
  agent_runs ||--|{ agent_run_steps : "records"
  lessons ||--o{ lesson_passages : "indexed as"
  members ||--o{ companion_memories : "remembered in"
  members ||--o{ companion_journal_entries : "recounted in"
  lesson_activities ||--o{ lesson_passages : "transcript of"
  lessons ||--o{ quiz_questions : "lesson of"
  lessons ||--o{ lesson_captions : "lesson of"
  lessons ||--o{ quiz_question_keys : "lesson of"
  lessons ||--o{ question_attempts : "lesson of"
  lessons ||--o{ activity_progress : "lesson of"
  lessons ||--o{ review_items : "lesson of"
  courses ||--o{ lecture_lessons : "course of"
  members ||--o{ review_ratings : "owns"
```

## Migration version

`public.latest_migration_version()` returns the newest version that `supabase_migrations.schema_migrations` records, or null when none. **Built.**

- Only `service_role` may execute it. The server calls it for the [version report](../../features/installation-and-upgrades.md).
- It runs with its owner's rights, because the migration table is not in `public`.
- It returns no other column.

## Shared rules

- Every table follows the [rules for every table](../README.md#rules-for-every-table).
- Every read rule checks that the caller is an active member ([ADR-0010](../../adr/0010-member-rights.md)).
- A lesson owns its activities, caption tracks, questions, answer keys, sources and flashcards. One version number on the lesson guards them all ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- A row whose fields depend on its `kind` keeps them in one `jsonb` column ([ADR-0016](../../adr/0016-json-for-kind-content.md)).
- A row that only one member may read carries that member's id.
- Only the server writes the four `agent_` tables, and no admin reads them ([ADR-0006](../../adr/0006-agent-runs.md)).
- Only the server writes `question_attempts`, `activity_progress`, `review_items`, `review_ratings`, `lesson_passages` and `files` ([ADR-0011](../../adr/0011-database-clients.md), [ADR-0003](../../adr/0003-file-storage.md)).
- `members`, `lessons`, `courses` and `files` take the soft-delete trio. A part of a draft lesson is hard-deleted, because no record points at it yet ([ADR-0017](../../adr/0017-soft-delete.md)).
- The server stores an attempt, progress or a review item only for a shared or published lesson ([ADR-0035](../../adr/0035-member-drafts-and-shared-lessons.md)).
- A moment that a screen shows or sorts by has its own `<event>_at` and `<event>_by` columns, such as `published_at`.
- The system stores no saved position or lesson completion. Each is read from `activity_progress`. The day's review list is read from `review_items` and `review_ratings`.
