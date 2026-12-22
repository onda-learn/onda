---
title: Lessons and learning activities
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
description: "How an admin builds a lesson from one learning goal and an ordered sequence of videos and quizzes."
audience: [admin]
shipped: false
related: [README.md, ../workflows/prepare-lesson.md, lesson-media.md, learning-progress.md]
tags: [lessons, activities, authoring]
---

# Lessons and learning activities

An admin builds a short lesson around one learning goal. Each learning activity gives the learner one step toward that goal.

## One lesson can include several rounds of practice

A new draft starts with a Video followed by a Quiz. The admin can add, remove and reorder activities in the [lesson form](../workflows/prepare-lesson.md). Each Video has one [media source](lesson-media.md). Each Quiz keeps its questions, correct answers and feedback when moved.

For example, a lesson on asking open questions could use four activities.

| Position | Activity | Learner task |
| --- | --- | --- |
| 1 | Video | Watch a colleague open a conversation. |
| 2 | Quiz | Identify which question invites a longer answer. |
| 3 | Video | Watch a second conversation stall after a yes or no answer. |
| 4 | Quiz | Choose a follow-up that lets the speaker explain. |

The learner can leave after the first exchange and [resume](learning-progress.md) at the second. Both exchanges belong to the same lesson.

## What counts as an activity

Only Video and Quiz count in v0.1. A quiz can contain several questions. The pilot assumes at least one single-choice question per quiz. A document or note attached to the lesson adds no learner step.

A lesson records the language of its content. A new draft takes the admin's interface language, and the admin can change it.

Each choice of a question has its own explanation. The lesson form can let an admin enter one explanation and reuse it for several choices.

A lesson stands on its own. If courses ship later, the entire lesson will occupy one stop on the map. Moving that stop must preserve the original lesson.

## Planned: quizzes for a lecture or a course

A later release can add a quiz at the end of a lecture, and another at the end of a course. Such a quiz selects questions from the lessons of that lecture or course. It has no questions of its own. The original lessons stay unchanged.
