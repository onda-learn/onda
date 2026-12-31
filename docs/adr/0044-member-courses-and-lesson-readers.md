---
title: "ADR-0044: Let each member own courses, and open a shared lesson to named readers"
type: adr
id: ADR-0044
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-24
updated: 2026-12-31
related: [README.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0012-lesson-version-and-lock.md, 0035-member-drafts-and-shared-lessons.md, 0040-course-gate.md, ../data-models/public/courses.md, ../data-models/public/course-members.md, ../data-models/public/lesson-readers.md, ../data-models/public/lessons.md, ../features/courses.md, ../features/lesson-publication.md]
tags: [access, rls, courses, lessons, sharing, publication]
---

# ADR-0044: Let each member own courses, and open a shared lesson to named readers

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-24.

It replaces these decisions:

- [ADR-0035](0035-member-drafts-and-shared-lessons.md), decision 7, where only the server checks the publication rules, and decision 9, where every member reads a shared lesson.
- [ADR-0040](0040-course-gate.md), decision 2, where a lesson's courses gate it, and decision 6, where an admin passes that gate.
- [ADR-0012](0012-lesson-version-and-lock.md), decision 6, for the structural rules only.

## Context

Every member can build a course. The [course rules](../features/courses.md) and the [publication rules](../features/lesson-publication.md) say who may do what. This decision says how the database holds them.

- Only an admin could write a course. A course had no owner.
- A lesson's courses gated it, also when it was published. With member courses, any member could then hide another author's published lesson by placing it in their own course.
- Every member read a shared lesson by its id. A lesson shared against the rules was open to the whole organization.
- The function that shares a lesson trusted the server to have checked the publication rules. A member can call the function without the server.

## Decision drivers

1. A member must never take a published lesson away from other members.
2. A shared lesson must reach only members who chose to read it.
3. A rule that keeps a lesson safe to learn must hold however the database is called.
4. The loaders that write with the service role must keep working.
5. The rule for reading a lesson must exist once.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A published lesson is open to every member. A shared lesson opens through a reader row or a course member row.** | No member can hide a lesson. One short rule. | A course for invited members no longer hides a published lesson. |
| Keep the gate, and count only the courses that the lesson's author owns | An author keeps a published lesson private | A published lesson is then not a part that every member can build with. The rule needs the owner of each course. |
| Keep the gate as it is | No change to policies | Any member hides any published lesson. |
| A secret token in the share link | No reader table | Every read of a part needs the token. [ADR-0035](0035-member-drafts-and-shared-lessons.md) already rejected it. |

For the publication rules:

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **The function checks the structural rules. The server checks all of them.** | A lesson with no quiz or no correct answer cannot leave `draft`. Little SQL. | The structural rules exist in SQL and in the server. |
| Revoke the function from members | One copy of the rules | The move no longer runs as the member ([ADR-0002](0002-access-and-realtime.md)). |
| Move every rule into SQL | The database alone decides | Text limits and JSON shapes in two languages. |

## Decision

We will give a course one owner, keep course moves in functions, and compute the read of a lesson from its status, its readers and its courses.

### Course ownership

1. The member in `created_by` is the course's owner. It never changes. A course that the service role wrote can have no owner.
2. The write policies of a course, its lectures, its placements and its course members check the caller against [who manages a course](../features/courses.md#who-manages-a-course).
3. A member never writes `status` or `audience`. One Postgres function makes each move and checks the caller's right in current rows, as for a lesson.
4. The moves of decision 3 are the ones that [Publication and removal](../features/courses.md#publication-and-removal) and [Opening a course to everyone](../features/courses.md#opening-a-course-to-everyone) define. Those pages say who may make each move.
5. One function lets a member join a course. It writes the same row of `course_members` as an addition by someone who [manages the course](../features/courses.md#who-manages-a-course). It checks the [rules for course members](../features/courses.md#course-members) itself.
6. The database checks each placement against the [rules for lessons in a course](../features/courses.md#lessons-in-a-course).
7. The service role writes every column of a course directly. The guards are column grants and policies for members.

### Reading a lesson

8. One function in `private` answers whether the caller may read a lesson. The read policy of `lessons` uses it. Each part table keeps following the lesson.
9. For a published lesson, the function checks the status only. No course gates it.
10. For a shared lesson, the function looks for a row of `lesson_readers` that names the member. Without one, it looks for a row of `course_members` in a published course for invited members that places the lesson.
11. The function also passes the author and an admin, under the rules of [who can see a draft](../features/lesson-publication.md#who-can-see-a-draft) and [what members see](../features/lesson-publication.md#what-members-see).
12. One function adds a member's own reader row. The function that opens a course to everyone adds one for each course member on each shared lesson of the course. No function removes a row.
13. A second function returns the [preview of a shared lesson](../features/lesson-publication.md#what-members-see) to any active member, because the read policy hides the lesson until they accept.
14. A function that runs with its owner's rights and returns something of a lesson calls the function of decision 8.

### Publication rules

15. The function that moves a draft out of `draft` checks the structural part of the [publication rules](../features/lesson-publication.md#publication-rules) itself: which activities exist, the questions of each Quiz and the correct choice of each question.
16. The server keeps validating every publication rule before the call.

## Consequences

### Easier

- Removing a course member, unpublishing a course or disabling it is one write. It closes the course at the next check.
- A published lesson has one read rule that names no course.
- A lesson that breaks a structural rule cannot be shared, whichever way the function is called.

### Harder

- A course for invited members does not hide a published lesson. An author who wants a small audience leaves the lesson unreviewed, and an admin's approval then opens it to everyone.
- The structural rules exist twice. A new structural rule needs a change in SQL and in the server.
- Anyone who learns a course's id can join it once it is published. The id is a random UUID.
- Losing a course does not keep a member from a shared lesson whose id they know. They can accept its share, as any member with the link can.
- A course has no lock. It can change after an admin opened it to everyone.
- An admin's change of a course leaves no sign for its owner.
- A learning record can name a lesson that its member can no longer read. A reader of records must expect a missing lesson, as before.

### Not decided

- A list of readers for the author, and the removal of a reader.
- A member who leaves a course by themself.
- A change of a course's owner.

## Confirmation

- An integration test shares a draft that lacks each structural part, through the function alone, as a member and as an admin. Each is refused.
- An integration test reads a published lesson, placed only in a course for invited members, as a member outside that course. The member gets it.
- An integration test reads a shared lesson and each of its parts as the author, an admin, a reader, a course member, a removed course member and another member.
- An integration test runs each course function as the owner, an admin and another member, in each status.
- An integration test writes a course, a lecture, a placement and a course member as a member who is neither the owner nor an admin. Each is refused.
- An integration test places a shared lesson that the course's owner did not write, as the owner and as an admin. Each is refused.
- A test loads the starter course and finds it published for everyone.

## Links

- [`courses`](../data-models/public/courses.md), [`course_members`](../data-models/public/course-members.md), [`lesson_readers`](../data-models/public/lesson-readers.md), [`lessons`](../data-models/public/lessons.md)
- [Courses](../features/courses.md), [Lesson publication](../features/lesson-publication.md)
