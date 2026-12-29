---
title: Daily review
type: feature
status: draft
created: 2026-12-22
updated: 2026-12-28
description: "How Onda brings back a few questions and flashcards each day so a learner keeps what they learned."
audience: [learner, admin]
shipped: true
related: [README.md, companion.md, learning-progress.md, lesson-activities.md, my-ocean.md, ../workflows/review-daily.md, ../research/01-learning-science/ls3/findings.md, ../research/01-learning-science/ls4/findings.md, ../research/04-ai-in-education/aie5/findings.md]
tags: [learning, review, spacing, flashcards]
---

# Daily review

Each day Onda offers a learner a short review of what they practiced before. It takes about a minute and keeps earlier lessons from fading.

## What comes back

A review item is a quiz question or a flashcard of a lesson. Both enter review when the learner finishes that lesson. Only questions the learner has answered enter. A question they first answer later enters then. After an [update](learning-progress.md#when-a-lesson-is-updated), items that the lesson no longer holds do not return. A new question enters once the learner has answered as many of the Quiz's current questions as it asks. A [shared lesson](lesson-publication.md#sharing-a-lesson) counts like a published one.

Flashcards are optional. A lesson with flashcards is reviewed by its flashcards and its questions. A lesson without them is reviewed by its questions alone.

An item of a lesson that is no longer available leaves review.

## Flashcards

A flashcard has a front and a back, both short text. The lesson's author [asks Mây to write them](lesson-preparation.md) in a draft of the lesson, and they are published with it. A lesson holds at most 10. Mây writes each one from what the slides say. Flashcards appear only in review, never among the lesson's videos and quizzes.

## The daily session

- A learner rates at most three items a day. A session holds what is left of the three.
- Onda picks the items that are due, the longest-waiting first. It mixes questions and flashcards in random order.
- The home page and the Review screen offer the session while an item is due and the learner rated fewer than three that day.
- With nothing due, or with three items rated, there is no session for the rest of that day.
- A learner can stop after any item. What they rated is kept.
- The older [review list](learning-progress.md#resuming-and-reviewing) stays: a learner can still open any question they answered.

## Answering and rating

| Item | The learner | Counts as |
| --- | --- | --- |
| Question, wrong | Answers. The server scores it. Onda shows the feedback. The learner can go back to the last Video or Slides before that quiz. | Again |
| Question, correct | Answers, then says how it felt: Hard, Good or Easy. | Hard, Good or Easy |
| Flashcard | Reads the front, recalls, checks the back, then rates Again, Hard, Good or Easy. | The rating |

A right or wrong answer gets the same [short response](learning-progress.md#what-the-learner-sees-next) as in a lesson.

Onda does not ask a learner to rate a wrong answer. A learner who guessed right can say Hard.

## When an item returns

Onda schedules each item for each learner from that learner's own ratings. An item rated Again returns soonest. Each success moves the next return further away, and Easy moves it further than Hard. A new item first returns the next day.

Onda uses the FSRS scheduler for this.

## No overdue work

Leaving creates no debt, as in the rest of Onda.

- Onda shows no count of waiting items.
- After a break the session still holds at most three. Onda does not mention the missed days.
- Onda sends no reminder.

## Rewards

A rated item counts as learning that day for the [daily star and the streak](my-ocean.md).

Finishing the day's review earns 1 star, once per day. The review is finished when the learner has rated every item Onda offered that day and none is left. Stopping midway earns none.

A review earns less than a new lesson, which earns 3 stars and a piece of the reef. Untested: whether a star for review helps people return or adds pressure.

## Who sees it

Only the learner sees their review items, ratings and schedule. The rules of [practice and progress](learning-progress.md#who-sees-learning) apply.

## What the evidence supports

- Recalling an answer and then seeing the correction helps people remember it later. [Retrieval practice findings](../research/01-learning-science/ls3/findings.md).
- A later attempt beats repeating at once, and a gap of a day is a sound first step. [Spacing findings](../research/01-learning-science/ls4/findings.md).
- To watch a video again is not recall. It serves as the correction after a wrong answer.
- Untested: whether a personal schedule beats a simple rule for workplace skills. The evidence for it comes from narrow material such as vocabulary. [Adaptive review findings](../research/04-ai-in-education/aie5/findings.md).
- Untested: three items a day, the Hard, Good, Easy rating after a correct answer, and the star for a finished review.
