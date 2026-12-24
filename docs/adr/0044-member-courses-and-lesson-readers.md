---
title: "ADR-0044: Let each member own courses, and open a shared lesson to named readers"
type: adr
id: ADR-0044
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-24
updated: 2026-12-24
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

Every member can build a course. An admin approves a lesson for the whole organization, approves a course for everyone, and disables a course. The [course rules](../features/courses.md) and the [publication rules](../features/lesson-publication.md) hold the product behavior.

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
2. Only the owner writes a course, its lectures, its placements and its course members. An admin has no more right on a course's content than its owner's.
3. A member never writes `status` or `audience`. One Postgres function makes each move and checks the caller's right in current rows, as for a lesson.
4. The owner publishes and unpublishes. An admin opens a course to everyone after the owner's request, or declines the request with a note. An admin disables a published or unpublished course with a note. Enabling returns it to `unpublished`.
5. A member joins a course through one function, or the owner adds them. Both write the same row of `course_members`. The function refuses a member whom the owner removed.
6. A placement accepts a published lesson, or a shared lesson of the caller.
7. The service role writes every column of a course directly. The guards are column grants and policies for members.

### Reading a lesson

8. One function in `private` answers whether the caller may read a lesson. The read policy of `lessons` uses it. Each part table keeps following the lesson.
9. Every active member reads a published lesson. No course gates it.
10. A member reads a shared lesson when a row of `lesson_readers` names them for it. They also read it when they are a course member of a published course for invited members that places it.
11. The author reads their lesson in every status. An admin reads every shared or published lesson.
12. A member adds their own reader row through one function. The approval of decision 4 adds one for each course member on each shared lesson of the course, so they keep it. No one removes a row.
13. A second function returns the title, the goal and the author of a shared lesson to any active member. A member who holds the link can therefore see what they would accept.
14. A function that runs with its owner's rights and returns something of a lesson calls the function of decision 8.

### Publication rules

15. The function that moves a draft out of `draft` checks the structural rules itself: a Video or a Slides activity, a Quiz, a question in each Quiz, and one correct choice for each question.
16. The server keeps validating every publication rule before the call.

## Consequences

### Easier

- Removing a course member, unpublishing a course or disabling it is one write. It closes the course at the next check.
- A published lesson has one read rule that names no course.
- A lesson that breaks a structural rule cannot be shared, whichever way the function is called.

### Harder

- A course for invited members does not hide a published lesson. An author who wants a small audience leaves the lesson unreviewed, and an admin's approval then opens it to everyone.
- The structural rules exist twice. A new structural rule needs a change in SQL and in the server.
- A course without an owner has nobody who can change it through the app.
- Anyone who learns a course's id can join it once it is published. The id is a random UUID.
- Losing a course does not keep a member from a shared lesson whose id they know. They can accept its share, as any member with the link can.
- A course has no lock. Its owner changes it after an admin opened it to everyone.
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
- An integration test writes a course, a lecture, a placement and a course member as a member who is not the owner. Each is refused.
- An integration test places another member's shared lesson in a course and is refused.
- A test loads the starter course and finds it published for everyone.

## Links

- [`courses`](../data-models/public/courses.md), [`course_members`](../data-models/public/course-members.md), [`lesson_readers`](../data-models/public/lesson-readers.md), [`lessons`](../data-models/public/lessons.md)
- [Courses](../features/courses.md), [Lesson publication](../features/lesson-publication.md)
