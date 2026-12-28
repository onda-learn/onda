---
title: "ADR-0035: Let each member own drafts and share a lesson before review"
type: adr
id: ADR-0035
template: decision-record
version: 1.5.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-28
related: [README.md, 0010-member-rights.md, 0011-database-clients.md, 0012-lesson-version-and-lock.md, 0017-soft-delete.md, 0050-lesson-updates.md, ../data-models/public/lessons.md, ../features/lesson-publication.md]
tags: [lessons, publication, permissions, sharing]
---

# ADR-0035: Let each member own drafts and share a lesson before review

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

It replaces decisions 4 and 5 of [ADR-0012](0012-lesson-version-and-lock.md) and decision 7 of [ADR-0010](0010-member-rights.md), where only an admin changes a draft and a lesson is a draft or published.

[ADR-0044](0044-member-courses-and-lesson-readers.md) replaces decisions 7 and 9.

[ADR-0050](0050-lesson-updates.md) replaces decision 8 and the last sentence of decision 6: an update changes a shared or published lesson in place, and an updated lesson leaves its decline.

## Context

Every member can prepare a lesson, and can share it by link before an admin reviews it. The [publication rules](../features/lesson-publication.md) hold the business rules.

- A draft was readable and writable by every admin. Now it belongs to one member.
- A learner must be able to open a lesson that is not published yet, when they hold its link.
- A learner's records point at the parts of a lesson, so a lesson that someone learned must not change.
- A policy cannot know whether a caller holds a link.

## Decision drivers

1. A member must never read another member's draft.
2. A lesson that a learner may open never changes.
3. Review must not depend on a second copy of the lesson.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A third status, `shared`, readable by id** | One lesson, one lock rule, one row to review | Every list must filter on `published` |
| A secret token in the link, checked by a function | A policy stays closed | Every read of a part needs the token. A second read path. |
| Copy the lesson for review | The shared copy and the reviewed copy differ freely | Two lessons, two sets of learner records |
| Keep a shared lesson editable | The author corrects in place | A learner's progress can point at a removed part |

## Decision

We will give a lesson one author, add the status `shared`, and lock a lesson when it leaves `draft`.

### Ownership

1. The member in `created_by` is the lesson's author. It never changes.
2. Only the author reads and changes a draft and its parts. An admin has no more right on a draft than its author's.
3. The author reads the answer keys and sources of their own lesson in every status. An admin reads those of a shared or published lesson.

### Status

4. Status moves `draft` → `shared` → `published`, or `draft` → `published`. No path moves it back.
5. The author moves a draft to `shared`. An author who is an admin moves their own draft to `published` in the same write.
6. An admin moves a shared lesson to `published`, or declines it. A decline stores its moment, its admin and a note, and leaves the status `shared`. A declined lesson is never published.
7. The server validates the publication rules before a draft leaves `draft`. One Postgres function makes each move and checks the caller's right in current rows.
8. A lesson and its parts change only while the lesson is a draft. The soft delete of [ADR-0017](0017-soft-delete.md) stays the one exception.

### Reading a shared lesson

9. Every active member reads a shared lesson and its parts by id, as they read a published one. The link is the lesson's address. Onda keeps no token.
10. Every list, search and index returns published lessons only. The author's own list and the admins' review list are the two exceptions, and each names its statuses.
11. The server stores an attempt, progress and a review item for a shared or a published lesson.

### Copy and removal

12. One Postgres function copies a lesson and its parts into a new draft of the caller. Only the author copies a lesson. The copy gets new ids and shares the files.
13. The author soft-deletes their own draft or shared lesson. An admin soft-deletes any shared or published lesson.

## Consequences

### Easier

- Review reads the same rows that learners read.
- A correction never touches a learner's records.

### Harder

- A list that forgets its status filter shows a lesson before review. Each list needs a test.
- Anyone who learns a lesson's id can open it once it is shared. The id is a random UUID.
- An admin cannot open a member's draft to help with it.
- A typing mistake in a shared lesson needs a copy and a new link.

### Not decided

- A chosen audience for a shared lesson.
- How a copy relates to the lesson it came from, in a learner's records and in a course.

## Confirmation

- A test reads a draft as another member and as an admin who is not its author. Both get no row.
- A test shares a draft, then saves it from a form that read the earlier version. The save fails.
- A test reads a shared lesson by id as another member and gets it. The same member's lesson list does not hold it.
- A test approves a shared lesson as a member who is not an admin and is refused.
- A test declines a lesson, then approves it. The approval is refused.
- A test copies a shared lesson as its author and as another member. The second is refused.

## Links

- [ADR-0012: lesson version and lock](0012-lesson-version-and-lock.md)
- [ADR-0010: member rights](0010-member-rights.md)
- [`lessons`](../data-models/public/lessons.md)
- [Lesson publication](../features/lesson-publication.md)
