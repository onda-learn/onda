---
title: Take the course quiz
type: workflow
status: draft
created: 2026-12-24
updated: 2026-12-24
description: "How a learner who finished a course takes its quiz, leaves it and takes it again."
audience: [learner]
shipped: true
related: [README.md, ../features/courses.md, ../features/learning-progress.md, take-lesson.md, manage-course.md]
tags: [courses, quiz]
---

# Take the course quiz

## Purpose

Go back over a finished course in one quiz. [Courses](../features/courses.md#course-quiz) holds the rules.

## Prerequisites

Finish every lesson of a course whose quiz is on.

## Flow

1. The learner opens the course map. It shows that the course is done and offers the quiz.
2. The learner opens the quiz. Onda draws one Quiz from each lesson and shows the first question.
3. The learner submits an answer. The server scores it and Onda explains the result.
4. After a wrong answer, the learner tries again or continues. They can also go back to that lesson's video or slides.
5. After the last question, Onda says the quiz is done. The learner returns to the map, or takes the quiz again with a new draw.

## Result

- Finish a course and take its quiz. Check that Onda asks questions from each lesson, in course order.
- Reload the page in the middle. Check that the same question is there.

## Failures

- If an answer does not reach the server, Onda keeps the choice. Use Retry to send it again.
- If the map offers no quiz, a lesson is not finished or an admin turned the quiz off.
- If the course is no longer available, the link shows the not-found state.
