---
title: "ADR-0045: Count learners for authors and course owners"
type: adr
id: ADR-0045
template: decision-record
version: 1.0.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-24
updated: 2026-12-24
related: [README.md, 0010-member-rights.md, 0044-member-courses-and-lesson-readers.md, ../data-models/public/activity-progress.md, ../data-models/public/lessons.md, ../data-models/public/courses.md, ../features/learning-progress.md, ../features/courses.md, ../features/lesson-publication.md]
tags: [access, privacy, progress, courses, lessons]
---

# ADR-0045: Count learners for authors and course owners

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-24.

It replaces decision 13 of [ADR-0010](0010-member-rights.md), where one SQL function holds every count. Decision 11 stays: a member's progress rows are theirs alone.

## Context

Every member can write a lesson and own a course ([ADR-0044](0044-member-courses-and-lesson-readers.md)). The [progress rules](../features/learning-progress.md) say what an author and an owner may learn about their learners.

- An author could not tell whether anyone learned their lesson.
- An owner could not tell whether their course members finished the course.
- [ADR-0010](0010-member-rights.md) lets a member read only their own progress. No policy grants an admin or an author more.
- A count over very few learners names them. One learner and "1 finished" is that learner's record.

## Decision drivers

1. An author and an owner must see whether their work is used.
2. A learner's answers and results must stay private.
3. Neither an author, an owner nor an admin may read a row about one member.
4. A count must come from the progress rows. A second record of progress would drift from them.

## Options considered

| Option | Advantages | Disadvantages |
| :--- | :--- | :--- |
| **Functions that count the progress rows on each call** | No new table. A count always agrees with the learner's own progress. The policies of the progress tables stay as they are | Each call scans the lesson's progress rows |
| A read policy for authors and owners on the progress tables | No function | It opens every row, with its date and its activity. A count needs less |
| A function that returns each course member with their finished lessons | The owner sees who is behind | It gives a named member's progress to another member. [ADR-0010](0010-member-rights.md) forbids that, for admins too |
| No learning count for a course for invited members | Its owner cannot work out one member's progress from two counts | Most member courses are of this kind. Their owners would learn nothing about use |
| Stored counters, raised on each completion | Fast reads | A second record to keep right. A removed lesson or member leaves a wrong number |

## Decision

Functions count the progress rows on each call. The policies of the progress tables do not change.

### Counts

1. One function returns how many members started a lesson and how many finished it. The author and an admin may call it.
2. One function returns the same for a course, with the size of its member list. The owner and an admin may call it.
3. One function returns, for each lesson of a course, how many members finished it. The owner and an admin may call it.
4. A function returns counts only. It returns no member and no date.
5. A function hides its started and finished counts while fewer than five members started. It says that it hid them. An admin gets the same answer.
6. For a course for invited members, a function counts the members on its list. For a course for everyone, it counts every member.

## Consequences

### Easier

- An author and an owner see use without a new table or a new policy.
- A count cannot disagree with what the learner sees.

### Harder

- A count can still name learners. When every counted member finished, the caller knows it of each one they can name. The same holds when none finished. The threshold of decision 5 does not prevent this.
- The owner of a course for invited members chooses its members. Two counts, taken before and after they remove one member, differ by that member's finished lessons. Onda accepts this: the count is worth more to every owner than the guard against one who works to defeat it. The privacy page names the counts.
- An owner cannot see which member is behind. They ask the member.
- Each call counts rows. A lesson with very many learners may need a stored count later.

### Not decided

- Counts over time, and counts for each activity of a lesson.
- Whether a member may choose to show their progress in a course to its owner.

## Confirmation

Integration tests call each function as the author, the owner, an admin and another member. They cover the threshold on each side of five, the two audiences of a course and a course member whom the owner removed. One test reads the progress tables as the author, the owner and an admin, and gets no row of another member.

## Links

- [Practice and progress](../features/learning-progress.md#who-sees-learning) holds the rules a member reads.
- [`public.lessons`](../data-models/public/lessons.md#functions) and [`public.courses`](../data-models/public/courses.md#functions) hold the functions.
