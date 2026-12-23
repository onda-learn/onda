---
title: Prepare a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How an admin turns existing material into an ordered draft lesson."
audience: [admin]
shipped: false
related: [README.md, ../features/lesson-activities.md, ../features/lesson-media.md, publish-lesson.md, share-lesson.md]
tags: [authoring, video, quiz]
---

# Prepare a lesson

## Purpose

Prepare a [lesson](../features/lesson-activities.md) from existing material in one form.

## Prerequisites

Sign in as an Onda admin. Have a [video link or file](../features/lesson-media.md), questions, correct answers and feedback ready.

## Flow

1. The admin enters a title and one learning goal.
2. For the first Video, the admin pastes an HTTPS link or uploads a video. Onda shows a preview.
3. The admin can add a [transcript](../features/lesson-media.md#transcript) to the Video, by pasting it or uploading a caption file. Learners see it as [captions](../features/lesson-media.md#captions) in the lesson's language.
4. The admin enters quiz questions, correct answers and explanations.
5. The admin arranges the activities in the order learners will see them. Keep at least one video or one slides activity, and one quiz.
6. The admin can upload supporting documents and enter notes. Only admins can read these sources, even after publication.
7. The admin previews the draft and checks that each quiz still has the intended answers and feedback.

## Sequence

```mermaid
sequenceDiagram
    Admin->>Onda: Enter title and goal
    loop Each activity
        Admin->>Onda: Add a video or quiz
    end
    Admin->>Onda: Arrange activities and preview
    Onda-->>Admin: Show draft in learner order
```

## Result

The draft is ready to [share](share-lesson.md). Reopen it to check the sequence and any saved documents or notes.

## Failures

If a link fails, keep the draft and replace the link or upload the video. Resume an interrupted upload. If a supporting document fails, continue entering quiz questions manually.
