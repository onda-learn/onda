---
title: "ADR-0040: Let RLS gate a lesson by its courses"
type: adr
id: ADR-0040
template: decision-record
version: 1.0.1
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0003-file-storage.md, 0017-soft-delete.md, ../data-models/public/courses.md, ../data-models/public/course-members.md, ../data-models/public/lessons.md, ../features/courses.md]
tags: [access, rls, courses, lessons]
---

# ADR-0040: Let RLS gate a lesson by its courses

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

[ADR-0044](0044-member-courses-and-lesson-readers.md) replaces decisions 2 and 6.

## Context

A course can be limited to invited members and can be unpublished. A lesson then follows the courses that place it. The [course rules](../features/courses.md) hold the product behavior.

- [ADR-0002](0002-access-and-realtime.md) makes RLS the judge of each read.
- Many readers open a lesson: the lesson pages, the Lessons tab, the daily review, the companion's tools and its search. An agent's tools act as the member.
- A lesson has many part tables. Each has a policy that follows the lesson.
- [ADR-0010](0010-member-rights.md) reads a member's rights from current rows on every check.

## Decision drivers

1. A lesson that a member may not read must be unreadable through every reader, also a future one.
2. A removed course member and an unpublished course must take effect at the next check.
3. The rule must exist once.
4. A list of lessons must stay fast as courses and members grow.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **RLS computes the gate from current rows, through one function** | Every reader obeys it. A change takes effect at once. No copy to keep in step. | Each lesson read runs the check. |
| The server filters lessons in each query | No change to policies | Each reader must remember the filter. An agent tool or a new query can leak a lesson. |
| A stored table of who may read which lesson, kept by triggers | The cheapest read | Many triggers: placements, course status, audience, members. A missed case leaves a wrong right in place. |

## Decision

We will compute the gate in RLS from current rows.

1. One function in `private` answers whether the caller may read a course. The read policies of `courses`, `lectures`, `lecture_lessons` and `course_members` use it.
2. One function in `private` answers whether a lesson passes its courses for the caller. The read policy of `lessons` uses it.
3. Each part table of a lesson keeps following the lesson, so the gate reaches every part without a rule of its own.
4. Both functions run with their owner's rights and read the caller from the session. A policy on one table therefore never depends on the policy of another.
5. A function that runs with its owner's rights and returns something of a lesson applies the same gate: starting a companion run on a lesson, and reading a lesson's author. The companion's search runs with the caller's rights, so RLS gates it.
6. The author and an admin pass the gate. The check of the admin right stays the one of ADR-0010.
7. The server signs the URL of a cover only after it read the course through the member client ([ADR-0003](0003-file-storage.md)).
8. The database refuses a course that returns to `draft`.
9. Learning records are not gated. A member keeps reading their own progress, attempts and review rows.

## Consequences

### Easier

- A new reader of lessons is gated without new code.
- Removing a course member or unpublishing a course is one write.

### Harder

- A lesson read costs one more lookup. Indexes on the placement's lesson and on the course member's member carry it.
- A new function that returns lessons with its owner's rights must call the gate.
- A learning record can name a lesson that its member can no longer read. A reader of records must expect a missing lesson.

## Confirmation

- An integration test reads a course, its lectures, its placements, a lesson and each lesson part as an admin, the author, a course member, another member and a removed course member, for each audience and each course status.
- An integration test reads a lesson placed in two courses when one is open to the member and when none is.
- An integration test moves a course back to `draft` and finds it refused.
- An integration test runs the companion's search as a member who fails the gate and finds no passage of the lesson, no author and no run.
- A browser test opens the link of a gated course and of one of its lessons as a member who is not invited.

## Links

- [`courses`](../data-models/public/courses.md), [`course_members`](../data-models/public/course-members.md), [`lessons`](../data-models/public/lessons.md)
