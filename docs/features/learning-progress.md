---
title: Practice and progress
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, lesson-activities.md, ../workflows/take-lesson.md, ../workflows/review-lesson.md, ../adr/0010-member-rights.md]
tags: [learning, feedback, progress]
---

# Practice and progress

Members choose a published lesson and can stop at any time. Leaving creates no overdue work. A compact progress bar shows the current [activity](lesson-activities.md), for example “Activity 2 of 4”.

## What the learner sees next

| Event | Onda response |
| --- | --- |
| A video ends just before a quiz | Open the first question immediately. Keep a manual action to open that quiz. |
| A video ends before another video | Offer to play the next video. |
| Playback pauses or fails | Keep the activity incomplete. |
| The learner submits an answer | The server scores the answer. Explain why the choice was correct or incorrect. |
| The learner reads quiz feedback | Offer a retry or continuation in the planned order. |
| The final activity ends | Show the lesson summary. Earlier quizzes do not end the lesson. |

## When an activity counts as complete

| Item | Complete when |
| --- | --- |
| Video | Playback reaches the end. |
| Quiz | The learner has answered every question at least once, correctly or not. |
| Lesson | Every activity is complete. |

A wrong answer never blocks the next activity. A learner can retry a question without limit, and Onda keeps every attempt. A Quiz has no pass mark in v0.1.

Complete does not mean correct. Onda shows the result of each attempt and makes no claim of mastery.

A learner can open any activity of a lesson in any order. A learner who opens a Quiz before the video ends leaves that Video incomplete.

These rules follow the usual practice for ungraded quizzes in other learning products. Onda has not tested them with learners. A pass mark for a quiz is a common later option.

## Resuming and reviewing

Onda saves progress by activity. [Resuming](../workflows/take-lesson.md) brings the member back to the step they reached: the activity after the furthest one they completed. A learner with no completed activity starts at the first. [Review](../workflows/review-lesson.md) lets them try a previous question before replaying the video. A correct retry alone does not establish that they can apply the idea in a new situation.

Onda tells learners who can see their saved position, attempts and results. Other members, including admins, cannot view that history. The installation operator has database access and could read it. The notice says so.

The pilot measures how many learners return from counts only, never from one learner's records. See the [member rights decision](../adr/0010-member-rights.md).

The pilot assumes a personal review list and needs no scheduled reminders.
