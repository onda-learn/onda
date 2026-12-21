---
title: Publish a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../features/lesson-publication.md, prepare-lesson.md, take-lesson.md]
tags: [publication, preview]
---

# Publish a lesson

## Purpose

Make a [reviewed lesson](../features/lesson-publication.md) available to its audience.

## Prerequisites

Sign in as an Onda admin and open a [prepared draft](prepare-lesson.md).

## Flow

1. The admin checks the title, goal and activity order in the learner preview.
2. The admin plays each video and checks each quiz, including the feedback for incorrect answers.
3. The admin confirms that the material is suitable for the intended audience and selects publish.
4. Onda checks publication permission and makes the published lesson available to permitted members.
5. An invited member opens the lesson on a phone without joining a course.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Preview draft
    Onda-->>Admin: Show learner experience
    Admin->>Onda: Publish reviewed lesson
    alt Authorized
        Member->>Onda: Open published lesson
        Onda-->>Member: Show permitted lesson
    else Unauthorized
        Onda-->>Admin: Reject publication
    end
```

## Result

The member can [start learning](take-lesson.md). Check separately that the member cannot open a private draft.

## Failures

If preview fails, return to the draft and correct the activity. If Onda rejects publication, check the account’s publishing permission. An invitation alone does not grant that permission.
