---
title: Do the daily review
type: workflow
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "How a learner does the short review Onda offers each day."
audience: [learner]
shipped: true
related: [README.md, ../features/daily-review.md, review-lesson.md, take-lesson.md]
tags: [learning, review]
---

# Do the daily review

## Purpose

Keep what you learned by recalling a few items each day. [Daily review](../features/daily-review.md) holds the rules.

## Prerequisites

Sign in. You finished at least one lesson on an earlier day.

## Flow

1. The learner opens Onda. The home page and Review offer today's review while items are due and the learner rated fewer than three today.
2. The learner starts the session. Onda shows the first of at most three items.
3. For a question, the learner answers and the server scores it.
   - Wrong: Onda rates it Again and shows the feedback. The learner can replay the Video or Slides before that question's quiz, then return to the review.
   - Correct: the learner rates it Hard, Good or Easy.
4. For a flashcard, the learner reads the front and recalls the answer. They turn the card, then rate it Again, Hard, Good or Easy.
5. Onda schedules the item's next return and shows the next item.
6. After the last item, Onda says the review is done and offers a lesson. When the learner has rated every item Onda offered that day, they earn the day's [review star](../features/daily-review.md#rewards).

## Result

Each rated item has a new return date. The day counts as a learning day. Rating every item offered that day earns 1 star, once per day.

## Failures

- If the learner leaves midway, rated items keep their new dates. The others stay due. The learner can leave after any item.
- If nothing is due, Review says so and offers a lesson.
- If a lesson was removed, its items no longer appear.
- If the server cannot score or save, Onda keeps the item due and says to try again.
