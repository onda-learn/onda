---
title: Courses
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How a course arranges lessons into lectures, who reads it, how a learner finds courses, sees their place on the map and takes the course quiz."
audience: [learner, admin]
shipped: true
related: [README.md, ../workflows/manage-course.md, ../workflows/take-course-quiz.md, ../adr/0043-course-quiz-draw.md, ../data-models/public/course-members.md, lesson-activities.md, lesson-publication.md, learning-progress.md, ../workflows/take-lesson.md, ../data-models/public/courses.md]
tags: [courses, lectures, lessons]
---

# Courses

A course arranges existing lessons into an ordered path. An admin builds it. Members follow it when they choose. A map shows members where they stand.

## How a course is built

- A course has ordered lectures. A lecture has ordered lessons.
- A course places a lesson by reference. The lesson itself stays unchanged.
- A lesson appears at most once in a course.
- A lesson can belong to several courses or to none.

## Who reads a course

A course is for everyone or for invited members. The default is everyone.

### Course members

- An admin adds members to a course one at a time, in Supabase Studio. [Manage a course](../workflows/manage-course.md#add-or-remove-a-member) holds the steps.
- There is no group.
- Adding a member to a course for everyone grants no access. It only puts the course among the member's courses.
- Being added to a course sets no deadline, no required completion and no reminder.

### Reading a course

- A member reads a published course when it is for everyone or when they are its member.
- Any other course appears nowhere. Its link shows the not-found state.
- An admin reads every published course without being added.

### Reading a lesson

- A lesson in no course is open to every member.
- A lesson placed in courses needs one course that opens it to the member. That course is for everyone or has them as a member. It is not unpublished.
- A draft course counts. A draft course for invited members therefore already hides its lessons.
- The author and an admin always read the lesson.

### Losing a course

- A member loses a course when an admin removes them from it or unpublishes it. The loss takes effect at the next check.
- Their progress, stars, reef and review records stay.
- The [daily review](daily-review.md) offers no item of a lesson they cannot read. It offers the item again when access returns.
- My Ocean keeps the reef piece and names no lesson.
- Nothing tells the member.

## What members see

- A course needs no joining.
- A course never locks a lesson. A member opens any lesson they can read directly.
- The lesson being learned stays one tap from Home, through the keep-learning card.

### Explore

Explore is a tab of the [bar](home-page.md#the-bottom-bar). It lists every course the member can read as cover cards, by title.

- Each card shows the cover, the title and the state. A card opens the course map.
- A search by title narrows the list. It ignores accents.
- A course has an optional cover image, set in Studio. Without one, the card shows the course's theme artwork.

| Course | State on the card |
| --- | --- |
| Not started | The count of stops |
| Started | "N of M stops done" with a bar |
| Finished | Finished |

### My courses

The [home page](home-page.md) shows the member's own courses as cards in a sideways row, below the first screen.

- The row holds the courses they were added to and the courses they have started.
- Each card shows the count of done stops and links to the course map.
- A course is started when an activity of one of its lessons is complete.
- A finished course leaves the row.
- Started courses come first, last learned first. Courses not started follow, newest addition first.
- With no course to show, the row is absent.

### Lessons tab

The Lessons tab is one list of every lesson the member can read, in a course or not. It is ordered by title and has a search by title.

- Each lesson shows its state: a check mark when every activity is done, "N/M" while some are, nothing before.
- Below its title, a lesson names the courses that hold it and that the member can read. A course name opens its map.
- A draft lesson stays hidden, even inside a published course.

### Course map

**Built.** Each published course that the member can read opens as a themed map. The map shows a not-found state when the course is a draft, unpublished, deleted, unknown or not open to the member.

The map adds no progress record. It reads the member's lesson progress ([learning progress](learning-progress.md)).

#### Stops and the marker

- Each published lesson is one stop on the path, in course order. A draft lesson stays hidden.
- A stop is done when the member has completed every activity of its lesson, wherever they took it. Practice outside a course counts in every course that places the lesson.
- The marker stands on the current stop: the first stop in course order that is not done.
- The marker moves after each completed lesson, also inside one lecture.
- A member opens any stop at any time. A later stop finished first stays done.

#### Landmarks and the stage card

Each lecture is a stage, drawn as a landmark, in order. A lecture with no published lesson stays hidden. A landmark shows its lecture title and its place among the shown lectures, for example "2/5".

| Landmark | When |
| --- | --- |
| Completed | Every stop of its lecture is done |
| Current | It holds the marker |
| Upcoming | Otherwise |

Pressing a landmark shows its stage card. The card holds the lecture title, its place, each stop in order and one action.

| Stop on the card | Shows |
| --- | --- |
| Done | A check |
| Current | The lesson's stars |
| Later | Its number, with no lock |

- Every row opens its lesson.
- The action continues the current stop when the stage holds it. Otherwise it opens the stage's first stop.
- On a phone the card is a dialog that traps focus. It closes with Escape or its close control. Focus then returns to the landmark.

#### Header and controls

- The header holds the Onda mark, which leads Home. It also holds the member's streak and star total, the same numbers as on [Home](home-page.md). The streak waits for the first learning day.
- A bar and a count show how many stops are done.
- One pinned action names the current lesson by its position, for example "Continue · Lesson 4". It opens the lesson at the member's [resume point](learning-progress.md#resuming-and-reviewing).
- One control, "My position", scrolls to the current stop. A finished course hides it.

#### A finished course

When every stop is done, the map shows a completed state. It offers the [course quiz](#course-quiz) when the course has one. It names no other work.

#### Return from a lesson

- The lesson summary links to the map of the course that holds the lesson.
- When a member returns from the summary of a lesson they just finished, the marker travels along the path once. It goes from that stop to the new current stop.
- The marker stays still after a reload, with a link that names any other stop, and with reduced motion.

#### Theme

The map fills the screen with the theme's sky. The theme changes the artwork and the sky only.

| Theme | Sky |
| --- | --- |
| `islands` | A sea surface with waves and drifting glints |
| `mountains` | Layered pine ridges in drifting mist |
| `space` | A starry night |

- The sky moves slowly. It stops under reduced motion.
- A theme reuses its landmarks when a course has more lectures than the theme has artwork.

#### Phone and wide screens

- On a phone the map opens scrolled to the current stop.
- From 761 px the map has two columns. All themes share the layout.
- The left column holds the course title, progress, the selected stage's card and the position control.
- The right column holds the map, which scrolls on its own.
- In two columns, pressing a landmark changes the card and opens no dialog. The pinned action is absent.

#### Reading order and assistive technology

- Reading and keyboard order follow course order.
- Each stop shows its lesson title and its position.
- An icon shows the stop's state: a check, the marker or a play button. The state is also text for assistive technology.

## Course quiz

**Built.** A learner who finished a course can go back over it in one quiz. The quiz has no questions of its own. It draws whole Quizzes from the course's lessons. [Take the course quiz](../workflows/take-course-quiz.md) holds the steps.

### When the quiz opens

- Each course has the quiz on or off. The default is on. An admin changes it in Supabase Studio ([Manage a course](../workflows/manage-course.md#turn-the-course-quiz-on-or-off)).
- The map offers the quiz when every stop is done.
- The quiz link leads back to the map before that, or when the quiz is off.
- A lesson added to a finished course closes the quiz until the learner finishes that lesson.

### The draw

- Each published lesson gives one of its Quizzes, drawn at random. A lesson with a single Quiz always gives that one.
- Each learner gets their own draw.
- The drawn Quizzes follow the order of the lessons. Each shows all its questions, in the author's order.
- A reload keeps the draw and the question.
- Opening the quiz again from the map, or taking it again, makes a new draw.
- The draw changes nothing inside a lesson. There, a learner meets every Quiz in the order the author set.

### Answers and rewards

- The server scores and explains each answer as in a lesson. A learner can try a question again or continue.
- The answers join the learner's [practice records](learning-progress.md#resuming-and-reviewing).
- The quiz has no pass mark and shows no score. A course is finished without it.
- The quiz earns no star of its own. An answer counts toward the [learning day](my-ocean.md#rules), like any other.
- The quiz does not offer [Mây](companion.md), because each conversation in a lesson belongs to that lesson.

## Publication and removal

A course is a draft, published or unpublished.

- A course is a draft until an admin publishes it. A published course never returns to draft. A draft is therefore a course nobody has seen.
- An admin can change the arrangement of a published course at any time. This changes no lesson and no learning record.
- An admin can unpublish a published course and publish it again. Publishing it again shows everything as before.
- An admin can delete a course. Onda hides a deleted course and keeps its lessons.

An unpublished course follows these rules:

- It disappears from Onda for everyone, admins included. An admin still reads and changes it in Supabase Studio.
- It opens no lesson. Its lessons stay readable only through another course that is open to the member.
- To keep a lesson open, an admin takes it out of the course first. [Manage a course](../workflows/manage-course.md#unpublish-and-publish-again) holds the steps.

## Planned

- A [quiz for a lecture](lesson-activities.md#planned-quizzes-for-a-lecture).
