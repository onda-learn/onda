---
title: Lessons and learning activities
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-31
description: "How a lesson is built from one learning goal and an ordered sequence of videos, slides and quizzes, and how a learner reads slides."
audience: [admin, learner]
shipped: true
related: [README.md, courses.md, lesson-preparation.md, ../workflows/prepare-lesson.md, lesson-media.md, learning-progress.md]
tags: [lessons, activities, authoring]
---

# Lessons and learning activities

A member builds a short lesson around one learning goal. Each learning activity gives the learner one step toward that goal.

## One lesson can include several rounds of practice

A lesson holds its activities in order. Each Video has one [media source](lesson-media.md) and can show [captions](lesson-media.md#captions).

A new draft holds no activity. A Slides activity or a Quiz appears with the first save that has slides or questions. The author [prepares both with Mây](lesson-preparation.md) or edits them by hand. An author adds a Video [through their own agent](lesson-media.md#adding-a-video-link).

For example, a lesson on asking open questions could use four activities.

| Position | Activity | Learner task |
| --- | --- | --- |
| 1 | Video | Watch a colleague open a conversation. |
| 2 | Quiz | Identify which question invites a longer answer. |
| 3 | Video | Watch a second conversation stall after a yes or no answer. |
| 4 | Quiz | Choose a follow-up that lets the speaker explain. |

The learner can leave after the first exchange and [resume](learning-progress.md) at the second. Both exchanges belong to the same lesson.

## What counts as an activity

Video, Slides and Quiz count. A quiz holds at least one single-choice question. A [note](lesson-media.md#notes) kept with the lesson adds no learner step.

An activity can have a title and a short description. Both are optional. They help a learner find a part of the lesson, and they tell [Mây](companion.md) what each part covers.

- A title holds at most 80 characters and a description at most 200.
- The author names the slides and the quiz of a draft, by hand or with Mây. Their own agent can name every activity.
- A learner sees both on a video and on slides. On a quiz, a learner sees only the title.
- A quiz title should not hint at an answer.
- An admin who reviews the lesson sees both on every activity.

A lesson records the [language of its content](#the-lessons-language).

Each choice of a question has its own explanation. An explanation gives the reason only. It never opens with a verdict word, because Onda already says right or wrong.

A lesson stands on its own. It can also be part of one or more [courses](courses.md). The entire lesson is one stop in each course. The done state follows the lesson, so it stays when the stop moves.

## Optional activities

**Built.** An author can make an activity optional. A learner finishes the lesson without it.

- A new activity is required. An activity stays required until the author changes it.
- A lesson keeps at least one required activity. The [publication rules](lesson-publication.md#publication-rules) check it.
- The author changes the slides and the quiz of a draft by hand or with Mây. Their agent can change every activity. After sharing, they do so in an [update](lesson-publication.md#updating-a-lesson).
- A learner sees that an activity is optional before they start it. An admin who reviews the lesson sees it too.
- An optional activity keeps its place in the order. The learner can do it or skip it.
- [Practice and progress](learning-progress.md#when-an-activity-counts-as-complete) says what an optional activity counts toward.

## Questions of a quiz

**Built.** A quiz holds a pool of questions. Each time a learner opens it, Onda asks some of them.

- The author sets how many questions the quiz asks, from 1 to 20. The default is 1.
- A number above the size of the pool asks every question.
- Onda draws the questions at random and asks them in random order.
- The choices of each question also come in random order.
- A reload keeps the drawn questions. Opening the quiz again makes a new draw.
- The author changes the number by hand, with Mây or through their agent. After sharing, they do so in an [update](lesson-publication.md#updating-a-lesson).
- An admin who reviews the lesson sees every question and the number.

## Slides

**Built.** Slides are a second way to teach, beside Video. A learner reads them one at a time.

- One Slides activity holds 1 to 10 slides.
- Each slide uses one layout: title, points, image, quote, comparison or steps. A slide holds only the fields of its layout.
- A slide holds plain text. Onda draws every slide itself and stores no HTML. A value that looks like HTML or Markdown shows as written.
- The learner can move forward and back.
- The activity is complete when the learner reaches the last slide. A learner who returns resumes after it.
- Slides can take the place of a Video in the [publication rules](lesson-publication.md#publication-rules).
- [Mây](companion.md) reads the slides of a lesson as it reads a video's transcript. On a slide, the learner can ask Mây to explain it or give another example.
- The search over lessons covers the text of each slide of a published lesson.
- After a wrong answer, the learner can go back over the last Video or Slides before the quiz.

## Slide images

Any slide can carry one image with a text description. [Lesson media](lesson-media.md#slide-images) holds the rules.

## The lesson's language

**Built** for an author who works through [their own agent](agent-access.md).

- The author names the language of a lesson when they create the draft.
- A draft without a named language takes the author's interface language.
- The author can change the language while the lesson is a draft.

## Planned: choosing the language on a screen

The author names and changes the language in Onda itself.

## Planned: quizzes for a lecture

A later release can add a quiz at the end of a lecture. It would follow the rules of the [course quiz](courses.md#course-quiz) for the lessons of that lecture.
