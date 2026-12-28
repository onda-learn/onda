---
title: "ADR-0050: Let the author change how many questions a shared quiz asks"
type: adr
id: ADR-0050
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-28
updated: 2026-12-28
related: [README.md, 0012-lesson-version-and-lock.md, 0035-member-drafts-and-shared-lessons.md, 0046-quiz-question-draw.md, 0049-public-api-for-member-agents.md, ../features/lesson-activities.md, ../features/learning-progress.md, ../data-models/public/lessons.md]
tags: [quiz, lessons, publication]
---

# ADR-0050: Let the author change how many questions a shared quiz asks

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-28.

It adds one exception to decision 8 of [ADR-0035](0035-member-drafts-and-shared-lessons.md). It extends decision 1 of [ADR-0046](0046-quiz-question-draw.md) and changes its decision 5.

## Context

A lesson locks when it is shared, because a learner's records point at its parts. The number of questions that a Quiz asks is locked with it. No record points at that number, so a [change to it](../features/lesson-activities.md#changing-the-number-after-sharing) breaks none.

The server decides that a Quiz is complete from the attempts and the present number. If the number rises during a visit, a learner can answer every question they were given and still not complete the Quiz.

## Decision drivers

1. The questions, choices and answer keys of a shared lesson stay locked.
2. A learner who answers every question of a visit completes the Quiz.
3. No record exists only for this change.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **One function for the number, and the visit's number in its link** | The lock and its policies stay as they are. No table. | The browser says how many questions its visit asked. |
| A policy that lets the author update a shared Quiz | No function | A policy cannot limit the write to one field of `content`. |
| Sign the visit's number in the link | The server still decides the number. | A signature to make and check on every answer, for a Quiz with no pass mark |
| Store the start of each visit | The server knows the number of each visit | A table and its cleanup, for a rare change |
| Extend a visit when the number rises | Nothing new in the link | The learner's quiz grows while they take it. |

## Decision

We will change the number through one Postgres function, and keep a visit's number in its link.

1. [`public.set_questions_shown`](../data-models/public/lessons.md#functions) is the only path that changes a part of a shared or published lesson. It checks in current rows that the caller [may change the number](../features/lesson-activities.md#changing-the-number-after-sharing).
2. It raises the lesson's `version`, because the version covers every part.
3. It takes no version from the caller. It sets one value, so the last write wins and no other change is lost.
4. The link of a visit carries the number of questions beside the draw. A link without a valid number uses the present one.
5. An answer sends the visit's number as `visitCount`. The server takes the lowest of `visitCount`, the present number and the size of the pool. [Learning progress](../features/learning-progress.md) holds the completion rule.
6. The course quiz keeps no number in its link. It completes no Quiz, because the course is already finished.

## Consequences

### Easier

- An author corrects the number without a copy, and learners keep their progress.
- A visit keeps its length, whether the number rises or falls.

### Harder

- A learner can edit the number in the link and complete any Quiz with one answer. The server already trusts the browser for the end of a video, and a Quiz has no pass mark.
- A change can alter a course quiz that is under way.

## Confirmation

- An integration test calls the function as the author, another member, an admin who is not the author, and a suspended author. Only the first succeeds.
- An integration test changes the number and compares every other part of the lesson before and after.
- An integration test raises the number during a visit. The visit's last answer completes the Quiz.
- An integration test raises the number after a learner completed the Quiz. It stays complete.
- A unit test reads the number from a link, valid and not.
