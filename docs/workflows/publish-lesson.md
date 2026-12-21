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

> **First release.** An admin does these steps in Supabase Studio ([ADR-0019](../adr/0019-studio-authoring.md)). The form described below comes later.

Publish a [reviewed lesson](../features/lesson-publication.md) while keeping [supporting documents and notes](../features/lesson-media.md) private.

## Prerequisites

Sign in as an Onda admin and open a [prepared draft](prepare-lesson.md).

## Flow

1. The admin checks the title, goal and activity order in the learner preview.
2. The admin plays each video and checks each quiz, including the feedback for incorrect answers.
3. The admin confirms that the material is suitable for the intended audience and selects publish.
4. Onda checks publication permission and locks the lesson against edits. Permitted members can now open it.
5. An invited member opens the lesson on a phone without joining a course.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Preview draft
    Onda-->>Admin: Show learner experience
    Admin->>Onda: Publish reviewed lesson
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

If another admin has already published the draft, Onda rejects further changes. Reopen the published lesson to check its contents.

If preview fails, return to the draft and correct the activity. If Onda rejects publication, check the account’s publishing permission. An invitation alone does not grant that permission.
