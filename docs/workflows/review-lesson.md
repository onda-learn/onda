---
title: Review a previous question
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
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

- Sign in with the account you used to [take the lesson](take-lesson.md).
- The lesson must still be available to you.

## Flow

1. The learner opens Review. Onda lists the lessons with their attempts. With no attempts, it says "Nothing to review yet." and links to the lessons.
2. The learner opens a question. Onda hides the earlier answer. The learner can replay the video.
3. The learner submits a fresh answer. The server scores it and keeps it as a new attempt. Onda shows the feedback.
4. The learner chooses what to do next:
   - retry;
   - replay the video to see the example again;
   - reveal their earlier answer.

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

The learner receives feedback on the new attempt and does not have to watch the video again.

## Failures

- If the lesson is deleted, its questions leave the review list. A direct link to one shows that the lesson is no longer available.
- If the learner never answered the question, Onda says so. It offers one action that opens the lesson.

Check the signed-in account and confirm access with the admin.
