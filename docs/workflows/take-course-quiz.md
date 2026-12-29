---
title: Take the course quiz
type: workflow
status: draft
created: 2026-12-24
updated: 2026-12-25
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

1. The learner opens the course map of the finished course, or stays on the [summary](../features/learning-progress.md#the-lesson-summary) of the lesson that finished it.
2. The learner opens the quiz. Onda draws questions from each Quiz of the course.
3. The learner submits an answer. The server scores it and Onda explains the result.
4. After a wrong answer, the learner chooses what to do next:
   - "Try again" answers the same question again.
   - "Continue" goes on.
   - "See it again" goes back to the lesson's video or slides before that question.
5. After the last question, Onda says the quiz is done. It leads to the course's [chest](collect-treasure.md) while the chest is unopened. The learner can also return to the map, or take the quiz again with a new draw.

## Result

Finish a course and take its quiz. Check that Onda asks questions from each lesson, in course order.

## Failures

- If the page reloads, Onda keeps the same draw and the same question.
- If an answer does not reach the server, Onda keeps the choice. Use Retry to send it again.
- If the map offers no quiz, a lesson is not finished or the course's owner turned the quiz off.
- If the course is no longer available, the link shows that it is not available.
