---
id: 3
type: story
title: "A finished course offers a quiz from its lessons"
parent: epic-find-place-in-course
covers: [E05-REQ-10, E05-REQ-11, E05-REQ-12]
okrs: [OKR-1]
invariants: [INV-2, INV-10]
context:
  - docs/features/courses.md
  - docs/workflows/take-course-quiz.md
  - docs/adr/0043-course-quiz-draw.md
  - docs/data-models/public/courses.md
  - docs/development-guide/implementation-rules.md
after: [2]
refined: true
hitl: false
risk: medium
---

# A finished course offers a quiz from its lessons

## Description

A learner who finished a course goes back over it in one quiz. Onda draws questions at random from each Quiz of its lessons. An admin can turn the quiz off for a course.

## Requirements

- **E05-REQ-10.1 — Setting:** Each course shall hold one on or off setting for its quiz, on by default.
- **E05-REQ-10.2 — Admin only:** Only an admin shall change that setting.
- **E05-REQ-11.1 — Offer:** WHEN every stop of a course is done and its quiz is on, the map shall offer the quiz.
- **E05-REQ-11.2 — Closed:** IF a stop is not done or the quiz is off, THEN the quiz link shall lead back to the map.
- **E05-REQ-12.1 — Draw:** The quiz shall take, from every Quiz of every published lesson, as many questions as that Quiz asks, at random.
- **E05-REQ-12.2 — Order:** The Quizzes shall follow the order of the course, each with its drawn questions in random order.
- **E05-REQ-12.3 — Same draw:** WHEN the learner reloads a question, Onda shall show the same question of the same draw.
- **E05-REQ-12.4 — Again:** WHEN the learner takes the quiz again, Onda shall make a new draw.
- **E05-REQ-12.5 — Answers:** The server shall score and store each answer like an answer in a lesson.
- **E05-REQ-12.6 — End:** After the last question, Onda shall say that the quiz is done and offer the way back to the map.

## Invariants & Boundaries

- INV-2 — Independent access. INV-10 — Course reuse.
- Must not change: the order of activities inside a lesson, progress rules, rewards.
- Must not add: a pass mark, a score, a star for the quiz, a record of who took it, a lecture quiz.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E05-REQ-10.1, 10.2 | New course; admin and member update the setting | On by default; admin succeeds, member is refused | Integration — `pnpm test:integration` |
| E05-REQ-11.2 | Unfinished course; setting off; draft course; invited course without the member | Not found for each | Integration |
| E05-REQ-12.1, 12.2 | Lesson with two Quizzes; same and different draw ids | The set number of questions from each Quiz, in course order; the same id repeats the draw; every question appears over many draws | Unit — `pnpm test:unit`, Integration |
| E05-REQ-11.1, 12.3, 12.5, 12.6 | Finish a two-lesson course, take the quiz, reload on question 2 | Question 2 again, one stored answer per question, done screen, map | Browser — `pnpm test:e2e` |

Verify: Finish a course on a phone, take its quiz, reload in the middle and reach the done screen. Turn the setting off in Studio and check that the map no longer offers it.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-find-place-in-course/epic-find-place-in-course.md
- feature — docs/features/courses.md, section Course quiz
- decision — docs/adr/0046-quiz-question-draw.md

## Notes

- Decision (2026-12-25): A Quiz asks a set number of its questions at random, in a lesson and in the course quiz. This replaces the draw of whole Quizzes.
- Decision (2026-12-24): The story was written after the build, to record the settled rules.
