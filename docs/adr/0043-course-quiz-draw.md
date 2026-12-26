---
title: "ADR-0043: Keep the draw of a course quiz in its link"
type: adr
id: ADR-0043
template: decision-record
version: 1.0.0
status: superseded
deciders: [Lưu Trọng Hiếu]
created: 2026-12-24
updated: 2026-12-25
related: [README.md, 0046-quiz-question-draw.md, 0011-database-clients.md, 0016-json-for-kind-content.md, ../features/courses.md, ../data-models/public/courses.md, ../data-models/public/question-attempts.md]
tags: [courses, quiz]
---

# ADR-0043: Keep the draw of a course quiz in its link

## Status

**Superseded** by [ADR-0046](0046-quiz-question-draw.md) on 2026-12-25.

## Context

A [course quiz](../features/courses.md#course-quiz) draws one Quiz at random from each lesson of a finished course. The questions span several pages, so every page must know the same draw. The quiz records no result of its own.

## Decision drivers

1. A reload or the Back control shows the same questions.
2. Answers reach the server through the one path that scores them.
3. No record exists that nothing reads.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A draw id in the link** | No table and no write. Survives a reload. | Leaving through the map loses the draw. |
| A table of draws | A learner resumes on any device | A table, its policies and its cleanup, for a quiz that is short and optional |
| State in the browser | No table | A reload loses the draw and the place |

## Decision

We will keep the draw in the link.

1. The link carries a random UUID and the number of the question.
2. The server picks each lesson's Quiz from a hash of that UUID and the lesson id. The same link gives the same Quizzes while the course is unchanged.
3. An answer is an ordinary row of [`question_attempts`](../data-models/public/question-attempts.md). It does not record that the course quiz asked it.

## Consequences

### Easier

- The quiz reuses the scoring, the explanations and the question screen of a lesson.

### Harder

- Onda cannot tell who took a course quiz or how they did.
- A learner can choose their draw by editing the link. This gains nothing, because the quiz earns nothing.
- Rearranging the course can change a quiz that is under way.

## Confirmation

- Unit tests check that one id always gives one draw. An integration test checks who gets the quiz. A browser test reloads in the middle.
