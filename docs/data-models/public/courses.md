---
title: "public.courses"
type: data-model
status: draft
created: 2026-12-21
updated: 2026-12-31
related: [README.md, lectures.md, lecture-lessons.md, course-members.md, files.md, ../../adr/0044-member-courses-and-lesson-readers.md, ../../adr/0045-learning-counts.md, ../../adr/0040-course-gate.md, ../../adr/0017-soft-delete.md, ../../features/courses.md]
tags: [data-model, courses]
---

# `public.courses`

One ordered path through existing lessons. **Built.**

| Field | Type | Description |
| :---- | :--- | :---------- |
| `id` | `uuid` | Primary key. |
| `title` | `text` | The course title. |
| `description` | `text` | _Nullable._ A short text about the course. |
| `status` | `text` | `text` + `CHECK`: `draft`, `published`, `unpublished`, `disabled`. Default `draft`. See [Courses](../../features/courses.md#publication-and-removal). |
| `audience` | `text` | `text` + `CHECK`: `everyone`, `invited`. Default `invited`. |
| `cover_file_id` | `uuid` | _Nullable._ FK to `public.files`. The cover image. |
| `cover_preset` | `text` | _Nullable._ One of the 24 [cover keys](#cover-keys). |
| `is_featured` | `boolean` | Default `false`. Whether an admin [featured the course](../../features/courses.md#featured-courses). |
| `theme` | `text` | `text` + `CHECK`: `islands`, `mountains`, `space`. Default `space`. The artwork of the course map. |
| `has_final_quiz` | `boolean` | Default `true`. Whether a finished course offers its [quiz](../../features/courses.md#course-quiz). |
| `published_at` | `timestamptz` | _Nullable._ When the course was last published. |
| `public_requested_at` | `timestamptz` | _Nullable._ When the owner or an admin last asked to open the course to everyone. |
| `public_declined_at`, `public_declined_by`, `public_decline_note` | Multiple | _Nullable._ The moment an admin declined that request, that admin and their note. `public_declined_by` is a FK to `public.members`. |
| `disabled_at`, `disabled_by`, `disable_note` | Multiple | _Nullable._ The moment an admin disabled the course, that admin and their note. `disabled_by` is a FK to `public.members`. |
| `is_deleted`, `deleted_at`, `deleted_by` | Multiple | Soft-delete trio. |
| `created_at`, `created_by`, `updated_at`, `updated_by` | Multiple | Audit fields. `created_by` is a _nullable_ FK to `public.members`: the course's owner. |

## Constraints

- `title` is 1 to 120 characters. `description` is at most 500 characters.
- At most one of `cover_preset` and `cover_file_id` has a value.
- `theme` changes artwork only. It never changes order or progress.
- `published_at` is set exactly when `status` is `published`.
- `status` never returns to `draft`. The [functions](#functions) make every other move of a member.
- `disabled_at`, `disabled_by` and `disable_note` are set together, exactly when `status` is `disabled`. `disable_note` is 1 to 500 characters.
- `public_declined_at`, `public_declined_by` and `public_decline_note` are set together, only when `public_requested_at` is set. `public_decline_note` is 1 to 500 characters.
- `created_by` never changes.
- `cover_file_id` names a file whose `purpose` is `course_cover`.

## Cover keys

| Collection | Keys |
| :--- | :--- |
| Islands | `palm`, `falls`, `beacon`, `sailboat`, `arch`, `seaplane`, `surfboard`, `pier` |
| Mountains | `camp`, `cabin`, `summit`, `backpack`, `cable-car`, `bridge`, `compass`, `aurora` |
| Space | `saturn`, `earth`, `mars`, `rocket`, `satellite`, `comet`, `rover`, `galaxy` |

## CRUD permissions

| Operation | Who can access | Conditions |
| :--- | :--- | :--- |
| **Create** | Member | A draft for invited members whose `created_by` is the caller. |
| **Read** | Creator, Admin, Member | The creator reads their course in every status. An admin reads every course. A member reads a published course whose `audience` is `everyone`, or that has them as a [course member](course-members.md). No read returns a deleted course. |
| **Update** | Creator, Admin | Both change the title, description, theme, `cover_preset` and `has_final_quiz` in every status. `status`, `audience` and the request and disable columns change only through a [function](#functions). Only an admin changes `is_featured`. `cover_file_id` changes only through a function. |
| **Delete** | Creator, Admin | Soft delete only. |

## Functions

Each function runs with its owner's right, reads the caller from the session and checks the caller's right in current rows. `public.arrange_course` and `public.courses_page` are the exceptions: they run as the caller. [Lectures](lectures.md#notes) describes the first. A refusal carries one SQLSTATE: `ON030` the course is not there for this caller in this state, `ON022` the caller has no right, `ON023` the note is not 1 to 500 characters, `ON031` the file may not be used, `ON032` the lesson cannot be placed.

| Function | Run by | Does |
| :--- | :--- | :--- |
| `public.courses_page(search, after_group, after_order, after_title, after_id, limit)` | A member | Returns one page of the published courses that the caller can read and that place a published lesson the caller can read, after the given sort key. The order is the one of [Explore](../../features/courses.md#featured-courses). The search ignores case and accents. Each row holds its sort key, whether the caller started it, and the counts of finished and all stops. Returns at most 301 rows. |
| `public.set_course_cover(course, preset, file)` | The owner, an admin | Sets `cover_preset` or `cover_file_id` and clears the other column, or clears both. The file is a verified `course_cover` that the caller sent, or the one that the course holds. Refuses any other with `ON031`. |
| `public.publish_course(course)` | The owner, an admin | Moves a draft or unpublished course to `published`. |
| `public.unpublish_course(course)` | The owner, an admin | Moves a published course to `unpublished`. |
| `public.request_public_course(course)` | The owner, an admin | Sets `public_requested_at` of a published course for invited members. Clears an earlier decline. |
| `public.approve_public_course(course)` | An admin | Sets `audience` to `everyone` on a published course whose request nobody declined. Adds a [reader row](lesson-readers.md) for each course member on each shared lesson the course places. |
| `public.decline_public_course(course, note)` | An admin | Sets the decline columns of such a course, with the trimmed note. |
| `public.courses_to_review()` | An admin | Returns the published courses for invited members whose request nobody declined, the oldest request first, with title and the owner's name. |
| `public.disable_course(course, note)` | An admin | Moves a published or unpublished course to `disabled` and sets the disable columns. |
| `public.enable_course(course)` | An admin | Moves a disabled course to `unpublished` and clears the disable columns. |
| `public.course_candidates(course, search)` | The owner, an admin | Finds active members by a part of the name that Onda shows or by a whole email. Returns at most 21 rows. The server gives 20 and says whether there are more. Returns `id`, `name`, a masked `email` and `added`. |
| `public.course_member_names(course, after_at, after_id, limit)` | The owner, an admin | Returns the `id` and `name` of the course's members and when each was added (`created_at`), the newest first. |
| `public.join_course(course)` | A member | Adds the caller as a [course member](course-members.md) of a published course. Does nothing when they already are one. Refuses a member who was removed from the list. |
| `public.course_preview(course)` | A member | Returns the title, the description and the owner's name of a published course. Returns nothing for any other course. |
| `public.course_learning_counts(course)` | The owner, an admin | Returns how many members started and finished the course, and the number of [course members](course-members.md) when `audience` is `invited`. It counts the course members when `audience` is `invited`, and every member when it is `everyone`. Returns neither of the first two counts, and says so, while fewer than five members started. |
| `public.course_lesson_counts(course)` | The owner, an admin | Returns each published lesson the course places with how many of the same members finished it. Returns no count, and says so, under the same threshold. |

## Notes

- A course holds no lesson content. Its lectures reference lessons ([courses](../../features/courses.md)).
- A published course has no lock.
- A course without an owner can exist. Only an admin changes such a course.
- The server's loader sets the owner of a course it writes: the admin who has been a member the longest.
- The server writes every column directly ([ADR-0044](../../adr/0044-member-courses-and-lesson-readers.md)).
- The write that deletes a course is the last one that can see it.
- The system sets `published_at` when `status` becomes `published` and clears it when the course leaves that status.
- A course opens a shared lesson to its course members ([lessons](lessons.md#reading-a-lesson)).
- An index on `published_at`, `title` and `id` of the published courses serves the search for the [next lesson](../../features/home-page.md#which-lesson-comes-next).
