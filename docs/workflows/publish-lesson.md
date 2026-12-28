---
title: Publish a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-28
description: "How an admin checks their own draft in preview and publishes it by sharing it."
audience: [admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, prepare-lesson-with-may.md, share-lesson.md, review-shared-lesson.md, take-lesson.md]
tags: [publication, preview]
---

# Publish a lesson

## Purpose

Publish a [reviewed lesson](../features/lesson-publication.md) while its [notes](../features/lesson-media.md#notes) stay private.

## Prerequisites

Sign in as an Onda admin. Open your own [prepared draft](prepare-lesson-with-may.md).

A draft belongs to its author. An admin does not publish another member's draft. A lesson that a member shared goes through [review](review-shared-lesson.md).

## Flow

1. The admin checks the title, goal and activity order in the learner preview.
2. The admin plays each video and checks each quiz, including the feedback for incorrect answers.
3. The admin confirms that the material is suitable for the intended audience.
4. The admin [shares](share-lesson.md) the lesson.
5. Onda checks the publication rules and the admin right. It locks the lesson, except for [how many questions its quiz asks](../features/lesson-activities.md#changing-the-number-after-sharing), and publishes it. Every member can now open it.
6. An invited member opens the lesson on a phone without joining a course.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Preview draft
    Onda-->>Admin: Show learner experience
    Admin->>Onda: Share own lesson
    Onda->>Onda: Check the rules and the admin right
    alt Admin right is current
        Onda-->>Admin: Lesson locked and published
        Member->>Onda: Open published lesson
        Onda-->>Member: Show activities without notes
    else Admin right was revoked
        Onda-->>Admin: Lesson locked, waits for review
    end
```

## Result

The member can [start learning](take-lesson.md).

- Check that the member cannot open drafts.
- Check that the member cannot read the notes.
- Check that the admin cannot edit any other part of the published lesson.

## Failures

- If the lesson is no longer a draft, Onda rejects further changes. Reopen the lesson to check its contents.
- If preview fails, return to the draft and correct the activity.
- If Onda names an unmet rule, correct it and share again.
- If the admin right was revoked, Onda shares the lesson but does not publish it. The lesson waits for [review](review-shared-lesson.md) by another admin. Onda also refuses an approval by the person who lost the right.
