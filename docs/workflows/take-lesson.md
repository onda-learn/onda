---
title: Take or resume a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How a learner takes a lesson from video or slides to quiz to summary, and resumes after leaving."
audience: [learner]
shipped: true
related: [README.md, ../features/companion.md, ../features/my-ocean.md, ../features/courses.md, ../features/learning-progress.md, ../features/lesson-activities.md, ../features/lesson-media.md, recover-account.md]
tags: [learning, quiz, progress]
---

# Take or resume a lesson

**Built.**

## Purpose

Work through a lesson and [keep your place](../features/learning-progress.md).

## Prerequisites

Sign in as a member with access to a published [lesson](../features/lesson-activities.md).

## Flow

1. The learner signs in and lands on the [home page](../features/my-ocean.md#the-home-page). They tap Keep learning, which opens the lesson at its saved position, open a [course map](../features/courses.md#course-map) from a course card on Home or in Explore and continue from the current stop, or pick any lesson from the Lessons tab of the bottom bar. A lesson needs no enrollment. Onda shows the first activity or the saved position and tells the learner who can see their progress.
2. The learner watches a video or reads [slides](../features/lesson-activities.md#slides). Under a video with [captions](../features/lesson-media.md#captions), the learner can choose their language or turn them off. If a quiz follows a video, Onda shows the first question as soon as playback ends. If another video follows, the learner can start it. On slides, the learner moves by the controls, a swipe or the arrow keys. On the last slide, Onda saves the activity and offers the next one.
3. The learner submits an answer. The server scores it and Onda explains the result.
4. The learner retries or continues after feedback. Onda saves progress by activity.
5. On the video, the slides, the quiz and the summary, the learner can open [Mây](../features/companion.md#where-the-learner-meets-mây) and ask. Opening the conversation pauses the video, and returning resumes it if it was playing. Nothing about Mây shows when the organization has configured no AI model. Mây changes nothing that the lesson earns or saves.
6. The learner can stop, sign out and return later. After the final activity, Onda shows the summary. It lists the [rewards](../features/my-ocean.md#the-lesson-summary) that finishing earned, one line each, and none for a repeat that earned nothing. The learner can open [My Ocean](../features/my-ocean.md) from the summary or the home page. From a summary that earned a coral, that coral grows in once. The summary's back action leads to the home page. The header link and other "back to lessons" links lead to the Lessons tab.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Open lesson
    Onda-->>Learner: Show current activity and position
    Onda-->>Learner: Show quiz when preceding video ends
    Learner->>Onda: Submit answer
    Onda->>Server: Score answer
    Server-->>Onda: Return result and explanation
    Onda-->>Learner: Offer retry or continuation
    Learner->>Onda: Return after a break
    Onda-->>Learner: Resume at saved activity
```

## Result

In a four-step lesson, leave at activity three and sign back in. Check that Onda returns to activity three. Finish the last step to see the summary with its reward lines. Open My Ocean and check that the reef has one coral and a sentence that names the lesson. Open the course map of a course that places the lesson, and check that the marker moved to the next stop.

## Failures

If a video pauses or fails, it stays incomplete. An uploaded video whose link expired asks Onda for a new link once and goes on from where it stopped; if that also fails, the learner sees the error notice. If the save at the last slide fails, use Retry saving. Use Retry to load it again. If the captions do not load, the video plays without them. If the next quiz does not appear automatically, use the manual quiz action. If an answer does not reach the server, Onda keeps the choice. Use Retry to send it again. If a progress save fails, use Retry saving. If the lesson is deleted or your account is suspended, Onda shows that the lesson is no longer available and no lesson content. If Mây cannot reply, a short notice offers to try again, and the learner's message stays. The lesson itself is not affected. If sign-in fails because of a forgotten password, [recover the account](recover-account.md).
