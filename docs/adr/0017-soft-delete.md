---
title: "ADR-0017: Remove members, lessons and files by soft delete"
type: adr
id: ADR-0017
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-21
related: [README.md, 0003-file-storage.md, 0010-member-rights.md, 0012-lesson-version-and-lock.md, ../data-models/public/README.md, ../features/account-access.md, ../features/lesson-publication.md, ../workflows/remove-member.md]
tags: [data-model, soft-delete, lessons, members, files]
---

# ADR-0017: Remove members, lessons and files by soft delete

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

This record adds one permitted write to the lock of [ADR-0012](0012-lesson-version-and-lock.md). It also extends the meaning of an active member in [ADR-0010](0010-member-rights.md).

## Context

People remove things: a member leaves, a lesson was a mistake, an upload is abandoned.

- Attempts and progress point at lessons, activities and questions. A learner's history must survive a removal.
- [ADR-0012](0012-lesson-version-and-lock.md) forbids every change to a published lesson.
- [ADR-0010](0010-member-rights.md) defines an active member by status alone.

## Decision drivers

1. A removal must never break a learner's history.
2. A removal must be reversible by the operator.
3. The publication lock must keep protecting lesson content.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Soft delete for records that others point at** | History stays. The operator can restore a row. | Every read rule must exclude deleted rows |
| Hard delete with cascade | No hidden rows | A removal erases learning records |
| A third lifecycle value, such as `withdrawn` | No extra columns | Mixes removal with the lifecycle. Needs a transition log. |

## Decision

We will remove members, lessons and files by soft delete.

1. `members`, `lessons` and `files` carry the soft-delete trio. No read returns a deleted row.
2. A part of a draft lesson is hard-deleted. No record points at a draft part, because a draft stores no attempt and no progress.
3. Deleting a lesson is the one write that the publication lock permits. It sets the soft-delete trio and changes no content.
4. An admin deletes a draft or a published lesson. Attempts and progress for that lesson stay.
5. A member is active when the status is `active` and the row is not deleted. Every access check uses this meaning.
6. The operator removes a member by soft delete in Studio. The member's learning records stay.
7. The database refuses the deletion of an Auth user who has a `members` row.
8. The cleanup job deletes a file row softly and removes its object. The row stays.

## Consequences

### Easier

- A mistaken removal is one edit to undo.
- A learner's review list stays whole after a lesson is withdrawn.

### Harder

- Every policy and list must exclude deleted rows. A missed filter shows a removed lesson.
- A removed member's Auth account remains until the operator handles it separately.
- Erasing a person's data on request needs its own procedure. This record does not provide one.

### Not decided

- A screen to restore a deleted lesson.
- Erasure of a member's data on request.

## Confirmation

- A test deletes a published lesson. Members no longer read it, and their attempts remain.
- A test changes the title of a published lesson and is refused.
- A test removes a member and repeats a read with the same token. The read returns no row.
- A test deletes an Auth user who has a `members` row. The database refuses.

## Links

- [`public` schema](../data-models/public/README.md)
- [Remove a member](../workflows/remove-member.md)
