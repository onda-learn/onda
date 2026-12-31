---
title: Take or resume a lesson
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-31
description: "How a learner takes a lesson from video or slides to quiz to summary, goes on to the next one, and resumes after leaving."
audience: [learner]
shipped: true
related: [README.md, take-course-quiz.md, ../features/companion.md, ../features/home-page.md, ../features/my-ocean.md, ../features/courses.md, ../features/learning-progress.md, ../features/lesson-activities.md, ../features/lesson-media.md, recover-account.md]
tags: [learning, quiz, progress]
---

# Take or resume a lesson

**Built.**

## Purpose

Work through a lesson and [keep your place](../features/learning-progress.md).

## Prerequisites

Sign in as a member with access to a published [lesson](../features/lesson-activities.md).

## Flow

1. The learner signs in. Onda opens the [home page](../features/home-page.md).
2. The learner opens a lesson in one of three ways. A lesson needs no enrollment.
   - Tap Keep learning. The lesson opens at its saved position.
   - Open a [course map](../features/courses.md#course-map) from Home or Explore. Then continue from the current stop.
   - Pick any lesson from Lessons.
3. Onda shows the first activity or the saved position. [Practice and progress](../features/learning-progress.md) says who can see a learner's progress.
4. The learner does the activity.
   - **Video.** The learner watches it. Under a video with [captions](../features/lesson-media.md#captions), they can choose the caption language or turn captions off.
   - **[Slides](../features/lesson-activities.md#slides).** The learner goes through them to the last one.
5. Onda leads to the next activity.
   - A quiz follows a video: Onda shows the first question when playback ends.
   - Another video follows a video: the learner can start it.
   - The learner finishes an activity they had skipped: Onda passes the ones already complete.
   - The learner opens the quiz before the video [counts as complete](../features/learning-progress.md#when-an-activity-counts-as-complete): the video stays incomplete.
   - The next activity is [optional](../features/lesson-activities.md#optional-activities): the learner does it or skips it.
   - The learner reaches the last slide: Onda saves the activity and offers the next one.
6. In a quiz, Onda [draws the questions](../features/lesson-activities.md#questions-of-a-quiz). The learner submits an answer. The server scores it. Onda explains the result.
7. The learner retries or continues. Onda saves progress by activity.
   When a required activity is still incomplete after the last one, Onda names it and leads there.
8. When every required activity is complete, Onda shows the summary. It lists each [reward](../features/my-ocean.md#the-lesson-summary) that finishing earned. A repeat that earned nothing lists none.
   If this finishes a course, the learner can [open its chest](collect-treasure.md) now or later.
9. The learner takes the [next step](../features/learning-progress.md#the-lesson-summary) that the summary leads to.
   - **A lesson.** One tap opens it. Continue at step 3.
   - **The course quiz.** Onda offers it when this lesson finished the course. See [Take the course quiz](take-course-quiz.md).
   - **The chest.** It leads when this lesson finished a course that offers no quiz. See [Collect a course treasure](collect-treasure.md).
   - **The home page.** It leads when Onda offers no other step.

   From the summary, the learner can also [learn the lesson again](../features/learning-progress.md#learning-a-lesson-again), stop and go to the home page, open the course map or open [My Ocean](../features/my-ocean.md).

The learner can stop at any step, sign out and return later.

The learner can open [Mây](../features/companion.md#where-the-learner-meets-mây) and ask on the video, the slides, the quiz and the summary. Mây changes nothing that the lesson earns or saves. When the organization has configured no AI model, nothing about Mây shows.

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

- In a four-step lesson, leave at activity three and sign back in. Check that Onda returns to activity three.
- Finish the last step. Check that the summary lists its rewards and leads to the next lesson.
- Open My Ocean. Check that the reef has one coral and a sentence that names the lesson.
- Open the course map of a course that places the lesson. Check that the next stop is now the current one.

## Failures

| What happens | Result, and how to continue |
| --- | --- |
| A video pauses or fails. | It stays incomplete. After a failure, use "Try again" to load it. |
| The link of an uploaded video expired. | Onda asks for a new link once and continues from where the video stopped. If that also fails, use "Try again". |
| The captions do not load. | The video plays without them. |
| The next quiz does not appear automatically. | Use the manual quiz action. |
| An answer does not reach the server. | Onda keeps the choice. Use Retry to send it again. |
| A progress save fails, also at the last slide. | Use Retry saving. |
| Onda cannot read what comes after the lesson. | The summary still shows. It leads to the home page. |
| The lesson is deleted. | Onda shows that the lesson is unavailable. It shows no lesson content. |
| Your account is suspended or removed. | Onda signs you out at the next page load. The operator handles [reactivation](change-member-access.md). |
| Mây cannot reply. | The learner can try again. Their message stays. The lesson itself is not affected. |
| Sign-in fails because of a forgotten password. | [Recover the account](recover-account.md). |
