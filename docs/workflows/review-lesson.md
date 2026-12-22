---
title: Review a previous question
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-21
description: "How a learner reviews a question they answered before."
audience: [learner]
shipped: true
related: [README.md, ../features/learning-progress.md, take-lesson.md]
tags: [learning, review]
---

# Review a previous question

**Built.**

## Purpose

Try a previous question from memory using [saved practice](../features/learning-progress.md).

## Prerequisites

Sign in with the same account used to [take the lesson](take-lesson.md). The lesson must still be available to you.

## Flow

1. The learner opens Review. Onda lists the lessons with their attempts, or says "Nothing to review yet." with a link to the lessons.
2. The learner opens a question. Onda shows it unanswered, with replay available.
3. The learner submits a fresh answer. The server scores it, keeps it as a new attempt and Onda shows the feedback.
4. The learner can retry, replay the video to revisit the example, or reveal their earlier answer.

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

If the lesson is deleted, its questions leave the review list. If a direct link points to one, Onda shows that the lesson is no longer available. If the member never answered the question, Onda says so and offers one action that opens its lesson. Check the signed-in account and confirm access with the admin.
