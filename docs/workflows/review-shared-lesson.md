---
title: Review a shared lesson
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-31
description: "How an admin finds a lesson that a member shared, reads it with its answers, and approves, declines or removes it."
audience: [admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, ../features/agent-access.md, share-lesson.md, publish-lesson.md, take-lesson.md]
tags: [review, publication, admin]
---

# Review a shared lesson

## Purpose

Decide whether a [shared lesson](../features/lesson-publication.md#review) becomes one of the organization's lessons, which every member finds and can place in a course.

## Prerequisites

Sign in as an Onda admin. A member has [shared a lesson](share-lesson.md) or [sent an update](update-lesson.md) of a published one.

## Flow

An admin can do each step below, except opening the lesson as a learner, through [their own agent](../features/agent-access.md#what-an-agent-can-do).

1. The admin opens their profile. "Lessons to review" lists the lessons that wait, the oldest first.
2. The admin opens one and reads the lesson. For each question, they see the correct choice and every explanation. The screen also shows the flashcards, the notes and the [references](../features/lesson-media.md#references).
3. The admin can also open the lesson as a learner does.
4. The admin chooses one answer. Their agent asks them before it sends the answer:
   - Approve. Onda publishes the lesson, and the "Not reviewed yet" label goes. An approved update replaces the current version.
   - Decline. The admin writes a note of 1 to 500 characters. The lesson leaves the list. After a declined update, learners keep the current version.
   - Remove a lesson, after one confirmation. The lesson's link stops working.
5. The author opens "My lessons" and reads the outcome: published, or declined with the note.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Open Lessons to review
    Onda-->>Admin: Waiting lessons, oldest first
    Admin->>Onda: Open one
    Onda-->>Admin: Lesson with answers, flashcards, notes and references
    alt Approve
        Admin->>Onda: Approve
        Onda-->>Admin: Lesson published
    else Decline
        Admin->>Onda: Decline with a note
        Onda-->>Admin: Lesson leaves the list
    end
    Author->>Onda: Open My lessons
    Onda-->>Author: State, and the note after a decline
```

## Result

An approved lesson appears in every member's lessons without the label. A declined lesson shows its note to its author. The author can [update it](update-lesson.md), and it waits for review again.

## Failures

- If the admin right was revoked, Onda refuses the answer and says that the member can no longer review lessons. The member stays signed in. Onda checks the right on every answer.
- If the author changed the lesson in the meantime, Onda refuses the answer and shows the new content. An update that its author changed leaves the list until they send it again.
- If another admin answered first, Onda says that the lesson no longer waits. That answer stands.
- If the author removed the lesson, there is nothing left to review.

An admin can also remove a published lesson. Members keep their records.
