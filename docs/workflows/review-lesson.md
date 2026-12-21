---
title: Review a previous question
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../features/learning-progress.md, take-lesson.md]
tags: [learning, review]
---

# Review a previous question

## Purpose

Try a previous question from memory using [saved practice](../features/learning-progress.md).

## Prerequisites

Sign in with the same account used to [take the lesson](take-lesson.md). The lesson must still be available to you.

## Flow

1. The learner returns to a previous lesson and opens a question before replaying the video.
2. The learner submits a fresh answer.
3. The server scores the answer. Onda shows the feedback.
4. The learner can retry or replay the video to revisit the example.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Open previous question
    Onda-->>Learner: Show question before replay
    Learner->>Onda: Submit new answer
    Onda->>Server: Score answer
    Server-->>Onda: Return result
    Onda-->>Learner: Show feedback
```

## Result

The learner receives feedback on the new attempt without having to watch the video again.

## Failures

If the lesson is missing, check the signed-in account and confirm access with the admin.
