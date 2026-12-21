---
title: Take or resume a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../features/learning-progress.md, ../features/lesson-activities.md, recover-account.md]
tags: [learning, quiz, progress]
---

# Take or resume a lesson

## Purpose

Work through a standalone lesson and [keep your place](../features/learning-progress.md).

## Prerequisites

Sign in as a member with access to a published [lesson](../features/lesson-activities.md).

## Flow

1. The learner opens a lesson. Onda shows the first activity or the saved position and tells the learner that only they can see their progress.
2. The learner watches a video. If a quiz follows, Onda shows the first question as soon as playback ends. If another video follows, the learner can start it.
3. The learner submits an answer. The server scores it and Onda explains the result.
4. The learner retries or continues after feedback. Onda saves progress by activity.
5. The learner can stop, sign out and return later. After the final activity, Onda shows the summary.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Open lesson
    Onda-->>Learner: Show current activity, position and privacy notice
    Onda-->>Learner: Show quiz when preceding video ends
    Learner->>Onda: Submit answer
    Onda->>Server: Score answer
    Server-->>Onda: Return result and explanation
    Onda-->>Learner: Offer retry or continuation
    Learner->>Onda: Return after a break
    Onda-->>Learner: Resume at saved activity
```

## Result

In a four-step lesson, leave at activity three and sign back in. Check that Onda returns to activity three. Finish the last step to see the summary.

## Failures

If a video pauses or fails, it stays incomplete. If the next quiz does not appear automatically, use the manual quiz action. If sign-in fails because of a forgotten password, [recover the account](recover-account.md).
