---
title: "ADR-0012: Version the lesson as one aggregate and lock it on publication"
type: adr
id: ADR-0012
template: decision-record
version: 1.5.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-28
related: [README.md, 0009-agent-workspace.md, 0010-member-rights.md, 0011-database-clients.md, 0016-json-for-kind-content.md, 0017-soft-delete.md, 0050-lesson-updates.md, ../features/lesson-publication.md, ../features/lesson-activities.md, ../workflows/publish-lesson.md]
tags: [lessons, publication, versioning, concurrency]
---

# ADR-0012: Version the lesson as one aggregate and lock it on publication

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0016](0016-json-for-kind-content.md) settles the open point about rows or one stored document.

[ADR-0017](0017-soft-delete.md) permits one write on a published lesson: its deletion, which changes no content.

[ADR-0035](0035-member-drafts-and-shared-lessons.md) replaces decisions 4 and 5: a draft belongs to its author, and a lesson locks when it is shared or published.

[ADR-0044](0044-member-courses-and-lesson-readers.md) replaces decision 6 for the structural rules: the database function checks them too.

[ADR-0050](0050-lesson-updates.md) settles revisions: an author updates a shared or published lesson through a draft.

## Context

The [publication rules](../features/lesson-publication.md) make a published lesson read-only. They also reject an edit from a form that was open before publication.

- Two admins can open the same draft.
- A lesson has parts: activities, questions, answer keys and sources. A reorder must keep each quiz intact.
- [ADR-0009](0009-agent-workspace.md) will later let an agent and an author edit one draft, each save based on a version number.

## Decision drivers

1. A stale form must never change a newer draft or a published lesson.
2. A learner's progress must keep pointing at the same activity after a reorder.
3. The lock must hold against a direct API call.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **One version number on the lesson** | One check covers every part. One rule for authors and agents. | Two admins editing different parts still conflict |
| A version number on each part | Fewer conflicts | A reorder touches many versions. Publication must check them all. |
| Last save wins | No conflict screen | A stale form overwrites newer work without notice |
| Lock in server code only | Simple policies | A direct API call with an admin token bypasses the lock |

## Decision

We will treat the lesson as one aggregate with one version number and a one-way publication lock.

1. A lesson owns its activities, questions, answer keys and sources. Onda changes them only through the lesson.
2. Each lesson carries one version number. Every draft save sends the version it read and raises it by one.
3. A save with an old version changes nothing and returns a conflict.
4. Status moves from `draft` to `published` once. No path moves it back.
5. RLS permits changes to a lesson and its parts only while the lesson is a draft and the caller is an admin.
6. The server validates the publication rules. The publish write carries the version that the server validated.
7. Each activity and each question keeps a stable id. A reorder changes positions only.
8. A draft save runs as one Postgres function, as [ADR-0011](0011-database-clients.md) requires.

## Consequences

### Easier

- Publication is one guarded write.
- An attempt or a progress record keeps a valid reference after a reorder.
- The agent workspace can reuse the version rule unchanged.

### Harder

- Two admins who edit one draft at the same moment see a conflict, even on different activities.
- The editor must show a conflict and let the admin reload.
- A published lesson cannot be corrected. The [publication rules](../features/lesson-publication.md) leave revisions open.

### Not decided

- How a revision of a published lesson affects past attempts.
- Whether the parts of a lesson are rows or one stored document. The data-model design decides.

## Confirmation

- A test saves a draft from two sessions that read the same version. The second save fails, and the first text stays.
- A test publishes a draft, then saves from a form that read the earlier version. The save fails.
- A test updates a published lesson directly with an admin token and is refused.
- A test reorders a draft. Each quiz keeps its questions, answers and feedback.

## Links

- [Publish a lesson](../workflows/publish-lesson.md)
- [Lessons and learning activities](../features/lesson-activities.md)
