---
title: Publish a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How an admin checks their own draft in preview and publishes it by sharing it."
audience: [admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, prepare-lesson.md, take-lesson.md]
tags: [publication, preview]
---

# Publish a lesson

## Purpose

Publish a [reviewed lesson](../features/lesson-publication.md) while keeping [supporting documents and notes](../features/lesson-media.md) private.

## Prerequisites

Sign in as an Onda admin and open your own [prepared draft](prepare-lesson.md). A draft belongs to its author, so an admin does not publish another member's draft. A lesson that a member shared goes through [review](review-shared-lesson.md).

## Flow

1. The admin checks the title, goal and activity order in the learner preview.
2. The admin plays each video and checks each quiz, including the feedback for incorrect answers.
3. The admin confirms that the material is suitable for the intended audience and [shares](share-lesson.md) the lesson.
4. Onda checks the publication rules and the admin right, publishes the lesson and locks it against edits. Permitted members can now open it.
5. An invited member opens the lesson on a phone without joining a course.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Preview draft
    Onda-->>Admin: Show learner experience
    Admin->>Onda: Share own lesson
    alt Authorized
        Onda-->>Admin: Confirm publication and lock edits
        Member->>Onda: Open published lesson
        Onda-->>Member: Show activities without admin documents or notes
    else Unauthorized
        Onda-->>Admin: Reject publication
    end
```

## Result

The member can [start learning](take-lesson.md). Check that the member cannot open drafts or retrieve supporting documents or notes. Verify that the admin cannot edit the published lesson.

## Failures

If the draft already left draft, Onda rejects further changes. Reopen the lesson to check its contents.

If preview fails, return to the draft and correct the activity. If Onda names an unmet rule, correct it and share again. If the admin right was revoked, the lesson is shared and waits for review instead of publishing.
