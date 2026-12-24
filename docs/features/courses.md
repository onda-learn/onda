---
title: Courses
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How a course arranges lessons into lectures, who reads it, how a learner finds and finishes a course, and how the course quiz works."
audience: [learner, admin]
shipped: true
related: [README.md, ../workflows/manage-course.md, ../workflows/take-course-quiz.md, ../adr/0043-course-quiz-draw.md, ../data-models/public/course-members.md, lesson-activities.md, lesson-publication.md, learning-progress.md, ../workflows/take-lesson.md, ../data-models/public/courses.md]
tags: [courses, lectures, lessons]
---

# Courses

A course arranges existing lessons into an ordered path. Members follow it when they choose.

## How a course is built

- A course has ordered lectures. A lecture has ordered lessons.
- A course places a lesson by reference. The lesson itself stays unchanged.
- A lesson appears at most once in a course.
- A lesson can belong to several courses or to none.
- A course can have a cover image.
- A course has one of three themes: islands, mountains or space. The theme changes the artwork only.

### Who manages a course

Any admin may create and change a course, its lectures, its lessons and its members. No other member may. Onda has no screen for this yet. [Manage a course](../workflows/manage-course.md) holds the steps.

## Who reads a course

A course is for everyone or for invited members. The default is everyone.

### Course members

- An admin adds members to a course one at a time. There is no group.
- Adding a member to a course for everyone grants no access. It only puts the course among the member's courses.
- Being added to a course sets no deadline, no required completion and no reminder.

### Reading a course

- A member reads a published course when it is for everyone or when they are its member.
- Onda shows a member no other course. A link to one says that the course is not found.
- An admin reads every published course without being added.

### Reading a lesson

- A lesson in no course is open to every member.
- A lesson placed in courses needs at least one course that opens it to the member. That course is for everyone or has them as a member. It is not unpublished.
- A draft course counts. A draft course for invited members therefore already hides its lessons.
- The author and an admin always read the lesson.

### Losing a course

- A member loses a course when an admin unpublishes it, or removes them from a course for invited members. The loss takes effect at the next check.
- Their progress, stars, reef and review records stay.
- The [daily review](daily-review.md) offers no item of a lesson they cannot read. It offers the item again when access returns.
- My Ocean keeps the reef piece and names no lesson.
- Nothing tells the member.

## What members see

- A course needs no joining.
- A course never locks a lesson. A member opens any lesson they can read, in any order.
- A draft lesson stays hidden, even inside a published course. So does a lecture with no published lesson.

### Explore

Explore lists every published course the member can read. A member can search it by title. The search ignores accents. Each course shows how far the member is.

### My courses

The [home page](home-page.md) lists the member's own courses. These are the published courses they were added to and those they have started.

- A course is started when the member completes an activity of one of its lessons.
- A finished course leaves this list. It stays in Explore.
- Started courses come first, the last learned first. Courses not started follow, the newest addition first.

### Lessons tab

The Lessons tab lists every published lesson the member can read, in a course or not. A member can search it by title, and the search ignores accents. Each lesson shows the member's progress and names the courses that hold it. It names only courses the member can read.

### Course map

**Built.** Each published course has a map. The map shows the member's place in the course.

- Each published lesson is one stop, in course order.
- A stop is done when the member has completed every activity of its lesson, wherever they took it. Practice outside a course counts in every course that places the lesson.
- The current stop is the first stop in course order that is not done.
- A member can finish a later stop first. It stays done.
- The member can continue the current lesson from the map, at their [resume point](learning-progress.md#resuming-and-reviewing).
- A course is finished when every stop is done. The map then offers the [course quiz](#course-quiz) when the course has one. It names no other work.
- The map adds no progress record. It reads the member's [learning progress](learning-progress.md).

## Course quiz

**Built.** A learner who finished a course can go back over it in one quiz. The quiz has no questions of its own. It draws whole Quizzes from the course's lessons. [Take the course quiz](../workflows/take-course-quiz.md) holds the steps.

### When the quiz opens

- Each course has the quiz on or off. The default is on. An admin can change it at any time.
- The map offers the quiz when every stop is done.
- Before that, or when the quiz is off, a link to the quiz leads to the map.
- A lesson added to a finished course closes the quiz until the learner finishes that lesson.

### The draw

- Each published lesson gives one of its Quizzes, drawn at random. A lesson with a single Quiz always gives that one.
- Each learner gets their own draw.
- The drawn Quizzes follow the order of the lessons. Each shows all its questions, in the author's order.
- A reload keeps the draw and the question the learner is on.
- Opening the quiz again from the map, or taking it again, makes a new draw.
- The draw changes nothing inside a lesson. There, a learner meets every Quiz in the order the author set.

### Answers and rewards

The server scores and explains each answer as in a lesson.

After a wrong answer, the learner has three choices:

| Choice | Result |
| --- | --- |
| "Try again" | The learner answers the same question again |
| "Continue" | The quiz goes on |
| "See it again" | The learner goes back to the lesson's video or slides before that question |

These rules also apply:

- The answers join the learner's [practice records](learning-progress.md#resuming-and-reviewing).
- The quiz has no pass mark and shows no score. A course is finished without it.
- The quiz earns no star of its own. An answer counts toward the [learning day](my-ocean.md#rules), like any other.
- The quiz does not offer [Mây](companion.md), because each conversation in a lesson belongs to that lesson.

## Publication and removal

A course is a draft, published or unpublished.

- A course is a draft until an admin publishes it. A published course never returns to draft. Members never see a draft.
- An admin can change the arrangement of a published course at any time. This changes no lesson and no learning record.
- An admin can unpublish a published course and publish it again. Publishing it again shows everything as before.
- An admin can delete a course. Onda hides a deleted course and keeps its lessons.

An unpublished course follows these rules:

- Onda shows it to no one, admins included.
- It opens no lesson. A member reads its lessons only through another course that is open to them. The author and admins still read them.
- To keep a lesson open to members, an admin takes it out of the course first.

## Planned

- A [quiz for a lecture](lesson-activities.md#planned-quizzes-for-a-lecture).
