---
title: Prepare a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-31
description: "How a member turns existing material into an ordered draft lesson."
audience: [learner]
shipped: false
related: [README.md, ../features/lesson-activities.md, ../features/lesson-media.md, publish-lesson.md, share-lesson.md]
tags: [authoring, video, quiz]
---

# Prepare a lesson

## Purpose

Prepare a [lesson](../features/lesson-activities.md) from existing material in one form.

## Prerequisites

- Sign in as an active member. The member is the lesson's author. Only the author edits a draft.
- Have a [video link or file](../features/lesson-media.md) ready.
- Have the questions, correct answers and feedback ready.

## Flow

1. The author enters a title and one learning goal.
2. For the first Video, the author pastes an HTTPS link or uploads a video. Onda shows a preview. Onda has no screen for this yet. The author adds a [link](../features/lesson-media.md#adding-a-video-link) or a [file](../features/lesson-media.md#sending-a-video-file) through their own agent.
3. The author can add a [transcript](../features/lesson-media.md#transcript) to the Video. They paste it or upload a caption file. Learners see it as [captions](../features/lesson-media.md#captions) in the lesson's language.
4. The author enters quiz questions, correct answers and explanations. The author can set [how many questions the quiz asks](../features/lesson-activities.md#questions-of-a-quiz).
5. The author arranges the activities in the order learners will see them. The [publication rules](../features/lesson-publication.md#publication-rules) say which activities a lesson needs. The author can make an activity [optional](../features/lesson-activities.md#optional-activities).
6. The author can add [references](../features/lesson-media.md#references) that Mây uses to answer learners. They can also keep private [notes](../features/lesson-media.md#notes).
7. The author previews the draft and checks that each quiz still has the intended answers and feedback.

## Sequence

```mermaid
sequenceDiagram
    Author->>Onda: Enter title and goal
    loop Each activity
        Author->>Onda: Add a video or quiz
    end
    Author->>Onda: Arrange activities and preview
    Onda-->>Author: Show draft in learner order
```

## Result

The draft is ready to [share](share-lesson.md). Reopen it to check the sequence and any saved references or notes.

## Failures

- If a link fails, keep the draft. Replace the link or upload the video.
- If an upload is interrupted, resume it.
- If a reference file fails, continue to enter quiz questions manually.
