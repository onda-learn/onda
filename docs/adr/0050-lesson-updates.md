---
title: "ADR-0050: Update a shared lesson in place through a draft"
type: adr
id: ADR-0050
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-28
updated: 2026-12-31
related: [README.md, 0012-lesson-version-and-lock.md, 0031-lesson-passage-search.md, 0035-member-drafts-and-shared-lessons.md, 0046-quiz-question-draw.md, ../features/lesson-publication.md, ../features/learning-progress.md, ../workflows/update-lesson.md, ../data-models/public/lessons.md, ../data-models/public/activity-progress.md]
tags: [lessons, publication, versioning, progress]
---

# ADR-0050: Update a shared lesson in place through a draft

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-28.

It replaces decision 8 of [ADR-0035](0035-member-drafts-and-shared-lessons.md): a lesson and its parts change only while the lesson is a draft. It settles what ADR-0012 and ADR-0035 left open about revisions.

## Context

An author can [update a lesson](../features/lesson-publication.md#updating-a-lesson) that others already learn.

- Links, courses, readers and learning records point at the lesson's id.
- Attempts, progress and review items point at the ids of its parts.
- Every draft tool, by hand, by Mây or by an agent, works on a draft row.
- An admin must be able to read an update before learners do.

## Decision drivers

1. The lesson keeps its link, its places in courses and its readers.
2. An old answer keeps pointing at the question that it answered.
3. Learners see the whole old lesson or the whole new one, never a mix.
4. The draft tools need no second way to write.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **An update is a draft, merged into the lesson in one transaction** | Ids stay. Every draft tool works unchanged. | The merge must match old and new parts |
| Edit the shared lesson directly | No second row | Learners see half-finished edits. An admin has nothing to review. |
| One lesson row for each version, with a pointer to the current one | Every version stays whole | Links, courses, readers, progress and rewards must all resolve the pointer |
| Keep the lesson locked and copy it | Nothing to build | A new link, and lost places in courses |

## Decision

We will make each update a draft that names its lesson, and merge it into the lesson when it is applied.

### The update

1. An update is a row of [`lessons`](../data-models/public/lessons.md) with the status `draft` and the id of the lesson that it updates. A lesson has at most one open update.
2. The author submits it with the function that shares a draft. The function applies it, or sets `submitted_at`. The [feature page](../features/lesson-publication.md#updating-a-lesson) says when an admin must approve.
3. RLS opens an update and its parts to an admin while `submitted_at` is set.
4. An approval and a decline name the version that the admin read. Any write to a submitted update withdraws it and raises its version, also one that skips the server. The version never goes back. An admin therefore never answers text that they did not see.

### The merge

5. One Postgres function applies an update in one transaction. It locks the lesson before its update.
6. A part with the same content keeps its id. A changed or removed part is retired: its row stays for the records that point at it. A changed part gets a new row.
7. Two questions are the same when their content and their answer key are equal. Two flashcards are the same when both sides are equal. A Video is the same when its source is equal, and Slides when their slides are equal.
8. A Quiz keeps its id, whatever changes in its questions. With several Quizzes, each one stays the Quiz that it shares most questions with. Titles, descriptions, transcripts, captions and notes change without a new id.
9. RLS hides a retired activity, question or flashcard from every member. The server filters retired parts wherever it reads with more rights.
10. The update is soft-deleted after the merge.

### Versions

11. `edition` is the number of the lesson that learners see. It rises by one with each applied update. `version` still counts saves, as [ADR-0012](0012-lesson-version-and-lock.md) decides.
12. A completion stores the edition in which the member completed the activity. A repeat raises that number.
13. When a member had finished the lesson, the merge gives them a completion for each new activity that the lesson requires, with the date they finished the lesson and their newest edition. They stay finished. No star, learning day or new edition comes from it.
14. The merge deletes the lesson's [search passages](0031-lesson-passage-search.md). The worker indexes the lesson again.

## Consequences

### Easier

- A correction keeps the link, the courses and the learners.
- An unchanged question keeps its answers and its review schedule.

### Harder

- A corrected typing mistake in a question makes a new question. Its review schedule starts again.
- Every read with the service role must leave out retired parts.
- Onda keeps no whole copy of an old version. It keeps the retired parts and the edition of each completion.
- Search misses a published lesson from its update until the next indexing.

## Confirmation

- A test applies an update with no change. Every part keeps its id.
- A test changes one question. The old question keeps its attempts, and no member reads it.
- A test updates a lesson that a member finished. The member stays finished and earns nothing.
- A test saves a submitted update, then approves the version from before. The approval is refused.
- A test reads an update as another member and gets no row.

## Links

- [Update a lesson](../workflows/update-lesson.md)
- [Lesson publication](../features/lesson-publication.md)
- [Practice and progress](../features/learning-progress.md)
