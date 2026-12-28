---
title: "ADR-0046: Draw quiz questions from a random id in the link"
type: adr
id: ADR-0046
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-25
updated: 2026-12-28
related: [README.md, 0043-course-quiz-draw.md, 0012-lesson-version-and-lock.md, 0016-json-for-kind-content.md, ../features/lesson-activities.md, ../features/courses.md, ../features/learning-progress.md, ../data-models/public/lesson-activities.md, ../data-models/public/question-attempts.md]
tags: [quiz, lessons, courses]
---

# ADR-0046: Draw quiz questions from a random id in the link

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-25.

It replaces [ADR-0043](0043-course-quiz-draw.md), which drew one whole Quiz from each lesson of a course.

[ADR-0050](0050-question-count-after-sharing.md) adds the number of questions to the link of decision 1, and changes decision 5.

## Context

A [Quiz asks some of its questions](../features/lesson-activities.md#questions-of-a-quiz), drawn at random. The [course quiz](../features/courses.md#the-draw) draws from the same Quizzes in the same way. The questions span several pages, so every page must know the same draw.

## Decision drivers

1. A reload or the Back control shows the same questions.
2. A lesson and a course quiz follow one rule.
3. A published lesson does not change ([ADR-0012](0012-lesson-version-and-lock.md)).
4. No record exists that nothing reads.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A draw id in the link** | No table and no write. Survives a reload. | Leaving the quiz loses the draw. |
| A table of draws | A learner resumes the same questions on any device | A table, its policies and its cleanup, for a short quiz |
| State in the browser | No table | A reload loses the draw and the place |

## Decision

We will keep the draw in the link, for a Quiz in a lesson and for the course quiz.

1. The link carries a random UUID and the number of the question. A link without a valid UUID gets a new one.
2. The server orders the questions of a Quiz by a hash of that UUID and the question id. It takes the first ones, as many as the Quiz asks.
3. The number is an optional field of the Quiz's [`content`](../data-models/public/lesson-activities.md#content-shape). The code reads an absent number as the default, so no published lesson is rewritten.
4. An answer is an ordinary row of [`question_attempts`](../data-models/public/question-attempts.md). It does not record the draw.
5. The server decides that a Quiz is [complete](../features/learning-progress.md#when-an-activity-counts-as-complete) from the attempts alone, not from the draw.

## Consequences

### Easier

- One function draws for both places.
- The course quiz reuses the scoring, the explanations and the question screen of a lesson.

### Harder

- A learner who leaves a Quiz halfway meets a new draw. Their answers still count.
- A learner can choose their draw by editing the link. The server still scores each answer.
- Onda cannot tell who took a course quiz or how they did.
- Rearranging a course can change a course quiz that is under way.

## Confirmation

- Unit tests check that one id always gives one draw, and that every question can be drawn.
- Integration tests check the number of questions, completion and what enters review.
- A browser test reloads in the middle of a quiz.
