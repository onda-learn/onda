---
title: Lessons and learning activities
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How a lesson is built from one learning goal and an ordered sequence of videos, slides and quizzes, and how a learner reads slides."
audience: [admin, learner]
shipped: true
related: [README.md, ../workflows/prepare-lesson.md, lesson-media.md, learning-progress.md]
tags: [lessons, activities, authoring]
---

# Lessons and learning activities

An admin builds a short lesson around one learning goal. Each learning activity gives the learner one step toward that goal.

## One lesson can include several rounds of practice

A new draft starts with a Video followed by a Quiz. The admin can add, remove and reorder activities in the [lesson form](../workflows/prepare-lesson.md). Each Video has one [media source](lesson-media.md) and can show [captions](lesson-media.md#captions). Each Quiz keeps its questions, correct answers and feedback when moved.

For example, a lesson on asking open questions could use four activities.

| Position | Activity | Learner task |
| --- | --- | --- |
| 1 | Video | Watch a colleague open a conversation. |
| 2 | Quiz | Identify which question invites a longer answer. |
| 3 | Video | Watch a second conversation stall after a yes or no answer. |
| 4 | Quiz | Choose a follow-up that lets the speaker explain. |

The learner can leave after the first exchange and [resume](learning-progress.md) at the second. Both exchanges belong to the same lesson.

## What counts as an activity

Video, Slides and Quiz count. A quiz can contain several questions. The pilot assumes at least one single-choice question per quiz. A document or note attached to the lesson adds no learner step.

A lesson records the language of its content. A new draft takes the admin's interface language, and the admin can change it.

Each choice of a question has its own explanation. The lesson form can let an admin enter one explanation and reuse it for several choices. An explanation gives the reason only: the learner screen already says right or wrong, so no explanation opens with a verdict word.

A lesson stands on its own. If courses ship later, the entire lesson will occupy one stop on the map. Moving that stop must preserve the original lesson.

## Slides

**Built** for the learner. Slides are a second way to teach, beside Video. A learner reads them one at a time on a phone.

- One Slides activity holds 1 to 10 slides.
- Each slide uses one layout: title, points, image, quote, comparison or steps. A slide holds only the fields of its layout.
- A slide holds plain text. Onda draws every slide itself and stores no HTML. A value that looks like HTML or Markdown shows as written.
- The learner moves forward and back by the controls, a swipe or the arrow keys, and sees their place, such as "3 of 6". No move goes past the first or the last slide.
- The activity is complete when the learner reaches the last slide. The server saves it once. The last slide then offers the next activity, and a learner who returns resumes after it.
- A lesson needs at least one Video or one Slides activity, and at least one Quiz.
- [Mây](companion.md) reads the slides of a lesson as it reads a video's transcript. On a slide, the card offers to explain it or give another example.
- The search over lessons covers the text of each slide of a published lesson.
- After a wrong answer, the quiz offers to go back over the last Video or Slides before it.

## Slide images

Any slide can carry one image with a text description. [Lesson media](lesson-media.md#slide-images) holds the rules.

## Planned: quizzes for a lecture or a course

A later release can add a quiz at the end of a lecture, and another at the end of a course. Such a quiz selects questions from the lessons of that lecture or course. It has no questions of its own. The original lessons stay unchanged.
