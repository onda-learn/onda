---
title: "ADR-0019: Manage content in Supabase Studio until Onda has admin screens"
type: adr
id: ADR-0019
template: decision-record
version: 1.4.0
status: rejected
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-21
related: [README.md, 0010-member-rights.md, 0011-database-clients.md, 0012-lesson-version-and-lock.md, 0016-json-for-kind-content.md, 0017-soft-delete.md, ../features/lesson-publication.md, ../features/courses.md, ../data-models/public/README.md]
tags: [authoring, studio, publication, scope, mvp]
---

# ADR-0019: Manage content in Supabase Studio until Onda has admin screens

## Status

**Rejected** by Lưu Trọng Hiếu on 2026-12-21.

Entering content in Supabase Studio is a shortcut for building the first runnable version. It is no product or design decision. [ADR-0012](0012-lesson-version-and-lock.md) and [ADR-0016](0016-json-for-kind-content.md) stand unchanged, and no rule moves into the database because of it. The text below is kept as a record of the rejected proposal.

## Context

The first release must answer one question: does a learner return after a lesson? That needs the learning screens. It does not need a lesson form.

- Supabase Studio already edits rows and runs SQL.
- Studio connects with a role that bypasses RLS. A rule that only RLS or server code enforces does not bind a Studio edit.
- A later lesson form must write the same rows, under the same rules.

## Decision drivers

1. Reach a usable learning loop with the least code.
2. A lesson entered by hand must meet the same rules as a lesson from a form.
3. No rework of tables or rules when the form arrives.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Studio for content, rules in the database** | No admin screens to build. One set of rules for Studio and a later form. | An admin needs Studio access. Entering JSON by hand is error-prone. |
| Build the lesson form first | Training staff need no Studio access | Delays the learning loop by the largest piece of UI work |
| Studio for content, rules in server code | Less SQL | A Studio edit bypasses every rule |
| Lesson files in the repository only | Reviewable content | Every lesson needs a deployment |

## Decision

We will manage lessons and courses in Supabase Studio until Onda has admin screens, and the database will enforce every content rule.

### Scope

1. The first release ships no admin screen: no lesson form, upload, preview screen or publish screen.
2. An admin enters lessons and courses in Studio. A video is a link in this release.
3. A lesson file can also load a whole lesson into the tables. The sample lessons use this path.
4. An admin previews a draft by opening it in the Onda learning screens. A preview stores no attempt and no progress.

### Rules that the database enforces for every role

5. One Postgres function publishes a lesson. It checks every [publication rule](../features/lesson-publication.md), including the content shapes of ADR-0016, and names the rule that failed.
6. The lesson status reaches `published` only through that function. The database refuses a direct edit of the status.
7. After publication, the database refuses a change to the lesson or its parts. The soft-delete trio is the one exception ([ADR-0017](0017-soft-delete.md)).
8. The database raises the lesson version on each change to the lesson or its parts.
9. The database refuses an update or a delete on attempts and progress.
10. One Postgres function deletes a lesson softly.
11. A draft can hold incomplete content. The checks run at publication.

### Later

12. A lesson form calls the same functions. It adds its own checks for earlier feedback and removes none.
13. A publication from Studio records no publisher, because Studio has no member session.

## Consequences

### Easier

- The first release needs only the learning screens.
- A mistake in hand-entered content is caught at publication, with a named reason.
- The lock holds against every client, including Studio.

### Harder

- A person who manages content needs Studio access, which also grants full database access.
- The publication rules live in SQL, so each rule needs an integration test.
- A draft can sit in a broken state until someone tries to publish it.
- Preparing a lesson is slower than in a form. Time to share a lesson cannot be measured fairly until the form exists.

### Not decided

- When the lesson form ships.
- The format of a lesson file.

## Confirmation

- A test publishes a valid lesson through the function with a privileged connection. Members then read it.
- A test breaks each publication rule in turn. The function refuses and names the rule.
- A test sets the status to `published` directly and is refused.
- A test changes a published lesson with a privileged connection and is refused.
- A test updates an attempt with a privileged connection and is refused.

## Links

- [Lesson publication](../features/lesson-publication.md)
- [Courses](../features/courses.md)
