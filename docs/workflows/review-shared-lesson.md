---
title: Review a shared lesson
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-25
description: "How an admin finds a lesson that a member shared, reads it with its answers, and approves, declines or removes it."
audience: [admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, share-lesson.md, publish-lesson.md, take-lesson.md]
tags: [review, publication, admin]
---

# Review a shared lesson

## Purpose

Decide whether a [shared lesson](../features/lesson-publication.md#review) becomes one of the organization's lessons, which every member finds and can place in a course.

## Prerequisites

Sign in as an Onda admin. A member has [shared a lesson](share-lesson.md).

## Flow

1. The admin opens their profile. "Lessons to review" lists the lessons that wait, the oldest first.
2. The admin opens one and reads the lesson. For each question, they see the correct choice and every explanation. The screen also shows the flashcards and the notes.
3. The admin can also open the lesson as a learner does.
4. The admin chooses one answer:
   - Approve. Onda publishes the lesson, and the "Not reviewed yet" label goes.
   - Decline. The admin writes a note of 1 to 500 characters. The lesson leaves the list and is never published.
   - Remove, after one confirmation. The lesson's link stops working.
5. The author opens "My lessons" and reads the outcome: published, or declined with the note.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Open Lessons to review
    Onda-->>Admin: Waiting lessons, oldest first
    Admin->>Onda: Open one
    Onda-->>Admin: Lesson with answers, flashcards and notes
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

An approved lesson appears in every member's lessons without the label. A declined lesson shows its note to its author. The author can [copy it into a new draft](share-lesson.md), correct it and share it again.

## Failures

- If the admin right was revoked, Onda refuses the answer and says that the member can no longer review lessons. The member stays signed in. Onda checks the right on every answer.
- If another admin answered first, Onda says so. That answer stands.
- If the author removed the lesson, there is nothing left to review.

An admin can also remove a published lesson. Members keep their records.
