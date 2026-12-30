---
title: "public.lessons"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-30
related: [README.md, lesson-activities.md, lesson-readers.md, ../../adr/0044-member-courses-and-lesson-readers.md, ../../adr/0045-learning-counts.md, ../../adr/0050-lesson-updates.md, ../../workflows/share-lesson.md, ../../adr/0012-lesson-version-and-lock.md, ../../adr/0017-soft-delete.md, ../../adr/0005-language-and-time.md, ../../features/lesson-publication.md, ../../workflows/publish-lesson.md]
tags: [data-model, lessons, publication]
---

# `public.lessons`

One lesson with one learning goal. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `title` | `text` | _Nullable._ The lesson title. |
| `goal` | `text` | _Nullable._ The one learning goal. |
| `content_language` | `text` | Language of the lesson content, as a language tag such as `vi` or `en`. The author can change it while the lesson is a draft. |
| `status` | `text` | `text` + `CHECK`: `draft`, `shared`, `published`. Default `draft`. See [Lesson publication](../../features/lesson-publication.md). |
| `version` | `integer` | Default `1`. Each save raises it by one. The caller gives the value. The database raises it only on a [submitted update](#constraints). |
| `edition` | `integer` | Default `1`. The version that learners see. Each applied update raises it by one. |
| `updates_lesson_id` | `uuid` | _Nullable._ FK to `public.lessons`. The lesson that this draft updates. |
| `submitted_at` | `timestamptz` | _Nullable._ When the author sent this update for approval. |
| `shared_at` | `timestamptz` | _Nullable._ When the author shared the lesson. |
| `declined_at`, `declined_by`, `decline_note` | Multiple | _Nullable._ The moment an admin declined the lesson, that admin and their note. `declined_by` is a FK to `public.members`. |
| `published_at`, `published_by` | Multiple | _Nullable._ The moment of publication and the admin who published. `published_by` is a FK to `public.members`. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. `created_by` is a FK to `public.members`: the lesson's author. |

## Constraints

- `title` is at most 120 characters. `goal` is at most 500 characters.
- A `shared` or `published` lesson has a non-blank `title` and a non-blank `goal`.
- `published_at` and `published_by` are set exactly when `status` is `published`.
- `version` is at least 1.
- `content_language` matches a language tag. It is not the language of a [caption track](lesson-captions.md) of the lesson.
- `status` moves from `draft` to `shared` or `published`, and from `shared` to `published`. It never moves back.
- `shared_at` is set when `status` is `shared`. It stays when the lesson is published.
- `declined_at`, `declined_by` and `decline_note` are set together, only while `status` is `shared` or on an update. `decline_note` is 1 to 500 characters.
- `created_by` never changes.
- `edition` is at least 1.
- `updates_lesson_id` is set only on a draft, and `submitted_at` only on an update. `submitted_at` and `declined_at` are never set together.
- One update that is not deleted exists for each lesson.
- `version` never goes down.
- Any write to a submitted update or to its parts clears `submitted_at` and raises `version`.

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Member | A draft whose `created_by` is the caller. |
| **Read** | Creator, Admin, Member | The creator reads their lesson in every status. An admin reads every shared or published lesson and every submitted update. A member reads every published lesson, and a shared lesson as [Reading a lesson](#reading-a-lesson) states. No read returns a deleted lesson. |
| **Update** | Creator, Admin | The creator changes a draft, and the write names the `version` it read. The creator shares it, and an admin publishes or declines a shared lesson, each through a [function](#functions). These moves change only status columns. |
| **Delete** | Creator, Admin | Soft delete only. The creator deletes their draft or shared lesson. An admin deletes a shared or published lesson. |

## Reading a lesson

A member reads a shared lesson when one of these holds:

- A row of [`lesson_readers`](lesson-readers.md) names them for the lesson.
- A course places the lesson, and the member is its [course member](course-members.md). The course is not deleted, its `status` is `published` and its `audience` is `invited`.

No course limits the read of a published lesson. Every part of a lesson follows the lesson ([ADR-0044](../../adr/0044-member-courses-and-lesson-readers.md)).

## Functions

Each function runs with its owner's right, reads the caller from the session and checks the caller's right in current rows. `public.lessons_page` is the exception: it runs as the caller. A refusal carries one SQLSTATE: `ON020` the lesson is not there for this caller in this state, `ON021` the version is stale, `ON022` the caller has no right, `ON023` the decline note is not 1 to 500 characters, `ON024` the lesson breaks a structural publication rule, `ON040` the lesson is not shared.

| Function | Run by | Does |
| :--- | :--- | :--- |
| `public.lessons_page(search, after_title, after_id, limit)` | A member | Returns one page of the published lessons that the caller can read, by title and id, after the given one. The order and the search ignore case and accents. Each row holds the count of live activities, how many the caller completed, and the published courses that the caller can read and that place the lesson. Returns at most 301 rows. |
| `public.start_lesson_update(lesson)` | The author | Returns the open update of their own shared or published lesson, and makes one with `copy_lesson` when there is none. |
| `public.share_lesson(lesson, version)` | The author | For an update: applies it and returns `updated`, or sets `submitted_at` and returns `submitted` when the lesson is `published` and the caller is not an admin. For another draft: moves the caller's own draft to `shared` and sets `shared_at`. Refuses a version other than the stored one. When the caller is an admin, publishes the lesson in the same write. Returns the new status. Refuses a lesson without a Video or Slides activity, without a Quiz, with a Quiz that has no question, or with a question whose key does not name exactly one of its choices. The server validates every [publication rule](../../features/lesson-publication.md#publication-rules) first. |
| `public.approve_lesson(lesson, version)` | An admin | Moves a shared lesson that nobody declined to `published`, with the moment and the admin. Applies a submitted update. Refuses a version other than the stored one, and any other lesson. |
| `public.decline_lesson(lesson, version, note)` | An admin | Sets `declined_at`, `declined_by` and the trimmed `decline_note` of a shared lesson that nobody declined. The lesson stays `shared`. On a submitted update, it also clears `submitted_at`. Refuses a version other than the stored one, and a note that is not 1 to 500 characters. |
| `public.lessons_to_review()` | An admin | Returns the shared lessons that nobody declined and the submitted updates, the oldest first, with title, the author's name and whether the row is an update. Refuses a caller who is not an admin now. |
| `public.copy_lesson(lesson)` | The author | Makes a new draft of the caller from their own shared or published lesson: new ids for the lesson, activities, slides, questions, answer keys, flashcards, sources and [caption tracks](lesson-captions.md). Choice ids and files stay. Returns the new id. |
| `public.accept_lesson_share(lesson)` | A member | Adds a [reader row](lesson-readers.md) for the caller on a shared lesson. Does nothing when the row exists or the lesson is published. Refuses any other lesson. |
| `public.shared_lesson_preview(lesson)` | A member | Returns the title, the goal, and the author's display name and avatar of a shared or published lesson. The caller need not be a reader. |
| `public.lesson_learning_counts(lesson)` | The author, an admin | Returns how many members started the lesson and how many finished it, from [`activity_progress`](activity-progress.md). Returns neither count, and says so, while fewer than five members started. Refuses any other caller. |
| `public.lesson_author(lesson)` | A member | Returns the display name and avatar of the member who shared a lesson the caller may read. Returns nothing for a lesson never shared. |

## Notes

- `version` covers the lesson and all its parts ([ADR-0012](../../adr/0012-lesson-version-and-lock.md)).
- `public.save_lesson_draft(lesson, version, basics, slides, questions, flashcards, notes, labels)` saves a draft as the caller, so RLS decides. It locks the lesson, then replaces each part it is given: the title, goal and language, the content of the Slides activity, the whole Quiz with its answer keys, and every [flashcard](lesson-flashcards.md). Given `notes`, it removes the named [notes](lesson-sources.md), then adds the new ones. Given `labels`, it sets the title and description of the Slides or the Quiz, and the Quiz's `questions_shown`. A missing Slides activity is created first and a missing Quiz last. It raises `version` by one and returns it. It refuses a lesson that is not the caller's draft, or a question id from another lesson (`ON012`), and an old `version` (`ON013`). The server validates every shape before the call.
- `public.save_lesson_document(lesson, version, document)` saves a whole draft as the caller, so RLS decides. The author's own tool uses it ([ADR-0049](../../adr/0049-public-api-for-member-agents.md)). `document` holds any of the title, goal, language, activities, flashcards, notes and [references](lesson-sources.md). A named list replaces the stored list, in order, and what it leaves out is deleted. Captions, transcripts, questions and answer keys go with their activity. It raises `version` by one and returns it. It refuses a lesson that is not the caller's draft, or an id from another lesson or of another kind (`ON012`), an old `version` (`ON013`), and a draft whose author agent has an unfinished [run](agent-runs.md) (`ON014`). The server validates every shape before the call.
- The content of a shared or published lesson changes only when an update is applied. Unchanged parts keep their ids, and replaced ones are retired ([ADR-0050](../../adr/0050-lesson-updates.md)).
- An applied update is soft-deleted. An open one is soft-deleted with its lesson.
- An update of a declined lesson clears the decline.
- A shared or published lesson stores learning records. A draft is a preview and stores none.
- A list or a search returns published lessons only. The creator's own list and the admins' review list name their statuses.
- The parts of a deleted lesson stay as rows. The lesson's flag hides them.
- The write that deletes a lesson is the last one that can see it.
- The attempts and progress of a deleted lesson stay.
- `content_language` is separate from a member's interface language ([ADR-0005](../../adr/0005-language-and-time.md)).
