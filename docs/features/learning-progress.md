---
title: Practice and progress
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How a learner moves through a lesson, gets feedback, resumes where they stopped and reviews earlier questions."
audience: [learner]
shipped: true
related: [README.md, lesson-activities.md, ../workflows/take-lesson.md, ../workflows/review-lesson.md, ../adr/0010-member-rights.md]
tags: [learning, feedback, progress]
---

# Practice and progress

**Built.** Members choose a published lesson and can stop at any time. Leaving creates no overdue work.

A compact progress bar shows the current [activity](lesson-activities.md). Each segment opens its activity. The current segment is violet, completed ones are mint and the rest are grey. The count, for example “Step 2 of 4”, is text for assistive technology only.

A member who opens a [shared lesson](lesson-publication.md#sharing-a-lesson) by its link learns it like a published one. Onda stores its attempts, progress and review items.

The author of a draft sees the same screens. The server scores each answer. It stores no attempt and no progress. A draft opens with a short note that nothing is saved.

## What the learner sees next

| Event | Onda response |
| --- | --- |
| A video ends just before a quiz | Open the first question immediately. Keep a manual action to open that quiz. |
| A video ends before another video | Offer to play the next video. |
| Playback pauses or fails | Keep the activity incomplete. After a failure, offer Retry. |
| The learner submits an answer | The server scores the answer. Explain why the choice was correct or incorrect. The response holds the explanation of the chosen choice only. |
| The learner reads quiz feedback | Offer Try again and Continue after a wrong answer. Offer Continue after a right one. |
| The connection drops on Check | Keep the choice. Retry sends the same attempt, so the server stores it once. |
| A progress save fails | Say so. Retry saving, with no new attempt. |
| The final activity ends | Show the lesson summary. Earlier quizzes do not end the lesson. |

## When an activity counts as complete

| Item | Complete when |
| --- | --- |
| Video | Playback reaches the end. |
| Slides | The learner reaches the last slide. |
| Quiz | The learner has answered every question at least once, correctly or not. |
| Lesson | Every activity is complete. |

A wrong answer never blocks the next activity. A learner can retry a question without limit, and Onda keeps every attempt. A Quiz has no pass mark in v0.1.

Complete does not mean correct. Onda shows the result of each attempt and makes no claim of mastery.

A learner can open any activity of a lesson in any order. A learner who opens a Quiz before the video ends leaves that Video incomplete. When Continue after the last quiz leads back to an incomplete activity, Onda opens it and says in one sentence what to finish.

These rules follow the usual practice for ungraded quizzes in other learning products. Onda has not tested them with learners. A pass mark for a quiz is a common later option.

## Resuming and reviewing

Onda saves progress by activity. [Resuming](../workflows/take-lesson.md) brings the member back to the step they reached.

- Resuming opens the activity after the furthest one the learner completed.
- A learner with no completed activity starts at the first.
- If only later activities are complete, resuming opens the first incomplete one.
- The summary appears only when every activity is complete.
- A saved mark appears only after the server confirms it.

[Review](../workflows/review-lesson.md) lists the lessons with the learner's attempts and the questions they answered. It follows the order of the lesson list. A learner opens a question and tries it before replaying the video. The earlier answer waits behind a reveal. A correct retry alone does not establish that they can apply the idea in a new situation.

Onda tells learners who can see their progress, answers, results and My Ocean. Other members, including admins, cannot view them. The installation operator has database access and could read them. The statement lives on its own privacy page, linked from the profile. No video, quiz or My Ocean screen repeats it.

The pilot measures how many learners return from counts only, never from one learner's records. The operator runs one database function. It returns two counts: members who learned on one day, and members who learned on two or more days. A day of [daily review](daily-review.md) counts like a day with a quiz answer. See the [member rights decision](../adr/0010-member-rights.md).

The pilot assumes a personal review list and needs no scheduled reminders.
