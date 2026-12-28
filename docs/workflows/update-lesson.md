---
title: Update a lesson
type: workflow
status: draft
created: 2026-12-28
updated: 2026-12-28
description: "How an author updates a shared or published lesson, how an admin approves the update, and what learners see before and after."
audience: [learner, admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, ../features/learning-progress.md, share-lesson.md, review-shared-lesson.md, take-lesson.md]
tags: [lessons, publication, versions]
---

# Update a lesson

## Purpose

Correct or renew a lesson that others already learn, and keep its link. The [rules for an update](../features/lesson-publication.md#updating-a-lesson) say who may do it.

## Prerequisites

Sign in as the author of a shared or published lesson.

## Flow

1. The author opens "My lessons" and selects "Update lesson". Their [agent](../features/agent-access.md) can start the update too.
2. Onda opens a draft with the lesson's current content. Learners still see the current version.
3. The author changes the draft by hand, with Mây or through their agent, and tries it as a learner.
4. The author selects "Update" and confirms. Onda checks the publication rules.
   - A rule is unmet: Onda lists each unmet rule and keeps the draft.
   - The lesson waits for review, was declined, or the author is an admin: learners see the new version at once.
   - A member's lesson is published: the update waits for an admin.
5. For an update that waits, an admin opens it under "Lessons to review" and approves it or declines it with a note.
   - Approve: learners see the new version.
   - Decline: learners keep the current version. The author reads the note, corrects the draft and sends it again.
6. A learner who opens the lesson learns the new version. A learner who had finished it reads that the lesson changed.

## Sequence

```mermaid
sequenceDiagram
    Author->>Onda: Start an update
    Onda-->>Author: Draft with the current content
    Author->>Onda: Change the draft, then update
    alt No approval needed
        Onda-->>Author: Lesson updated
    else A member's published lesson
        Onda-->>Author: Update waits for review
        Admin->>Onda: Read the update
        alt Approve
            Admin->>Onda: Approve
        else Decline
            Admin->>Onda: Decline with a note
            Onda-->>Author: Note in My lessons
        end
    end
    Learner->>Onda: Open the same link
    Onda-->>Learner: The version in use
```

## Result

"My lessons" shows the lesson with its new version number. The link and the places in courses are the same.

## Failures

- If the author saves an update that waits, Onda takes it out of review. The author sends it again.
- If the author changed the update while the admin read it, Onda refuses the answer. The admin answers once the author has sent the update again.
- If the lesson is removed, its open update goes too.
- If the author deletes the update, the lesson stays as it is.
- If a learner has a question open that the update replaced, Onda does not store the answer. It opens the current version.
