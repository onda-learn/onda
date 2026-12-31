---
title: Courses
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-31
description: "How a course arranges lessons, who owns and reads it, what an admin decides, how a learner finishes it, and how its quiz works."
audience: [learner, admin]
shipped: true
related: [README.md, ../workflows/manage-course.md, ../adr/0044-member-courses-and-lesson-readers.md, ../workflows/take-course-quiz.md, ../adr/0046-quiz-question-draw.md, ../data-models/public/course-members.md, lesson-activities.md, lesson-publication.md, learning-progress.md, ../workflows/take-lesson.md, ../data-models/public/courses.md]
tags: [courses, lectures, lessons]
---

# Courses

A course arranges existing lessons into an ordered path. Any member can build one. Members follow it when they choose.

## How a course is built

- A course has ordered lectures. A lecture has ordered lessons.
- A course places a lesson by reference. The lesson itself stays unchanged.
- A lesson appears at most once in a course.
- A lesson can belong to several courses or to none.
- The owner or an admin can upload a cover or choose one of 24 illustrations. A cover is a PNG, JPEG or WebP picture of at most 5 MB. A member uploads at most 20 a day. Onda checks the picture before the course shows it. Any illustration works with any map theme. Without a cover, the course shows its theme artwork.
- A course has one of three themes: islands, mountains or space. The theme changes the artwork only.

### Who manages a course

- Any active member can create a course. That member is its owner. The owner never changes.
- The owner edits course content, chooses the cover, manages course members, and publishes, unpublishes or deletes the course.
- An admin does the same on any course. The owner stays its owner.
- Only an admin can [feature](#featured-courses), [open to everyone](#opening-a-course-to-everyone) or [disable](#disabling-a-course) a course.
- The owner and an admin can learn [how many members started and finished](learning-progress.md#counts) the course and each of its lessons. They never see one member's progress.
- The [starter course](installation-and-upgrades.md#the-starter-course) belongs to the admin who has been a member the longest.

An owner builds, arranges, publishes and deletes a course through [their own AI agent](agent-access.md). They also manage its members there and ask to open it to everyone. An admin does these tasks on any course, and the tasks of an admin, in the same way. Onda has no screen for managing a course yet. [Manage a course](../workflows/manage-course.md) holds the steps.

### Lessons in a course

- A course takes any published lesson, whoever wrote it.
- It also takes a shared lesson that its owner wrote. This holds when an admin arranges the course too.
- It takes no draft, and no shared lesson of anyone else.
- Onda refuses a whole arrangement when it holds such a lesson, and names the lesson. The former arrangement stays.

## Who reads a course

A course is for invited members or for everyone. A new course is for invited members.

### Course members

- The owner or an admin adds members to a course one at a time. There is no group.
- A member who has the course's link can also join by themself, once the course is published. Onda has no screen for this yet, so the owner or an admin adds each member.
- Both ways put the member on the same list. The owner or an admin can remove a member from it.
- A removed member cannot join again by themself. The owner or an admin adds them back.
- Adding a member to a course for everyone grants no access. It only puts the course among the member's courses.
- Being added to a course sets no deadline, no required completion and no reminder.

### Finding members

- The owner of a course or an admin searches the active members by name or email, and chooses the member to add from the results. The search takes at least 2 characters and shows at most 20 members.
- When more than 20 members match, Onda says so, and the person narrows the search.
- A part of the name that Onda shows finds a member. An email finds a member only when it is complete. A result shows the name and a part of the email.
- Nobody else searches members for a course. The agent of the owner or an admin also lists the members of the course.

### Opening a course to everyone

- Only an admin opens a course to everyone.
- The owner of a published course asks for it, or an admin asks in their place. Admins find the request in a list, the oldest first. Asking again while a request waits keeps its place.
- An admin approves or declines. A decline needs a note of 1 to 500 characters. The owner can ask again.
- An admin asks and approves for their own course in the same way.
- The members of the course keep the shared lessons they could read.
- The approval covers no later change. The course can still change, and it stays for everyone. An admin who objects to a change corrects it or [disables](#disabling-a-course) the course.

### Reading a course

- A member reads a published course when it is for everyone or when they are its member.
- Onda shows a member no other course. A link to one says that the course is not found.
- The owner reads their course in every status.
- An admin reads every course.

### Reading a lesson

- Every member reads a published lesson. No course hides it.
- A course for invited members opens its shared lessons to its members. [Lesson publication](lesson-publication.md#what-members-see) holds the rule.
- A course for everyone shows other members only its published lessons.

### Losing a course

- A member loses a course when it is unpublished or disabled, or when they are removed from a course for invited members. The loss takes effect at the next check.
- They also lose the course's shared lessons. A shared lesson stays open to a member who accepted its own link, and a member who has that link can still [accept it](lesson-publication.md#what-members-see).
- Their progress, stars, reef and review records stay.
- The [daily review](daily-review.md) offers no item of a lesson they cannot read. It offers the item again when access returns.
- My Ocean keeps the reef piece and names no lesson.
- Nothing tells the member.

## What members see

- A course needs no joining.
- A course never locks a lesson. A member opens any lesson they can read, in any order.
- A lesson leads back to its course. When several courses hold it, it leads to the one published first. A lesson in no course that the member can read leads to the [Lessons tab](#lessons-tab).
- A lesson that a member cannot read stays hidden, even inside a published course. So does a lecture with no lesson they can read.

### Explore

Explore lists every published course the member can read. A member can search it by title. The search ignores accents. Each course shows how far the member is. The list [loads as the member scrolls](#long-lists).

### My courses

The [home page](home-page.md) lists the member's own courses. These are the published courses they were added to and those they have started.

- A course is started when the member completes an activity of one of its lessons.
- A finished course leaves this list. It stays in Explore.
- Started courses come first, the last learned first. Courses not started follow, the newest addition first.

### Lessons tab

The Lessons tab lists every published lesson the member can read, in a course or not. A member can search it by title, and the search ignores accents. Each lesson shows the member's progress and names the courses that hold it. It names only courses the member can read. Lessons are in order of title. The list [loads as the member scrolls](#long-lists).

### Long lists

Explore and the Lessons tab load a few items first.

- More items load near the end of the list. A member can also ask for more.
- Search covers every item the member can read, loaded or not.
- When loading more fails, the loaded items stay. After a failed search, the list is empty. In both cases, the member can try again.
- A member who opens an item and goes back finds the same search and the same place, up to the first 300 items.

### Course map

**Built.** Each published course has a map. The map shows the member's place in the course.

- Each published lesson is one stop, in course order.
- A stop is done when the member has completed every required activity of its lesson, wherever they took it. Practice outside a course counts in every course that places the lesson.
- The current stop is the first stop in course order that is not done.
- A member can finish a later stop first. It stays done.
- A done stop opens its lesson [to learn it again](learning-progress.md#learning-a-lesson-again).
- The member can continue the current lesson from the map, at their [resume point](learning-progress.md#resuming-and-reviewing).
- A course is finished when it has at least one stop and every stop is done. The learner earns a [treasure](my-ocean.md#course-treasures). The map also offers the optional [course quiz](#course-quiz) when enabled.
- The map adds no progress record. It reads the member's [learning progress](learning-progress.md).

## Course quiz

**Built.** A learner who finished a course can go back over it in one quiz. The quiz has no questions of its own. It draws questions from the Quizzes of the course's lessons. [Take the course quiz](../workflows/take-course-quiz.md) holds the steps.

### When the quiz opens

- Each course has the quiz on or off. The default is on. The owner or an admin can change it at any time.
- The map offers the quiz when every stop is done. The [summary](learning-progress.md#the-lesson-summary) of the lesson that finished the course offers it too.
- Before that, or when the quiz is off, a link to the quiz leads to the map.
- A lesson added to a finished course closes the quiz until the learner finishes that lesson.

### The draw

- Every Quiz of every published lesson gives as many questions as it [asks in its lesson](lesson-activities.md#questions-of-a-quiz), drawn at random.
- Each learner gets their own draw.
- The Quizzes follow the order of the course. The questions of one Quiz, and the choices of each, come in random order.
- A reload keeps the draw and the question the learner is on.
- Opening the quiz again from the map, or taking it again, makes a new draw.
- The draw changes nothing inside a lesson.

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
- After the last question, the quiz leads to the course's [chest](my-ocean.md#course-treasures) while it is unopened.
- The quiz earns no star of its own. An answer counts toward the [learning day](my-ocean.md#rules), like any other.
- The quiz does not offer [Mây](companion.md), because each conversation in a lesson belongs to that lesson.

## Publication and removal

A course is a draft, published, unpublished or disabled.

- A course is a draft until its owner or an admin publishes it. A published course never returns to draft. Only the owner and admins read a draft. The [course map](#course-map) opens once the course is published.
- The owner or an admin can change the arrangement of a published course at any time. This changes no lesson and no learning record.
- The owner or an admin can unpublish a published course and publish it again. Publishing it again shows everything as before.
- The owner or an admin can delete a course. Onda hides a deleted course and keeps its lessons. Its members lose the course and its shared lessons, as when it is [unpublished](#losing-a-course).

An unpublished course follows these rules:

- Onda shows it only to its owner and to admins.
- It opens no shared lesson. Its published lessons stay open to every member.

### Disabling a course

- An admin can disable a published or an unpublished course, whoever owns it. The admin writes a note of 1 to 500 characters.
- A disabled course follows the rules of an unpublished one.
- Its content can still change. Nobody can publish it.
- Only an admin enables it again. It is then unpublished, and the owner or an admin publishes it.

## Featured courses

Only an admin can feature a course or remove the mark. An admin can feature any number of courses. Onda has no screen for this yet. See [Manage a course](../workflows/manage-course.md).

Featuring a course grants no access. Only published courses the learner can read appear on [Home](home-page.md#featured-courses) or in Explore.

Explore lists each course once. Search keeps the same order. Within each group, the most recently published course comes first.

1. Featured courses the learner has yet to start.
2. Other courses the learner has yet to start.
3. All courses in progress.
4. All finished courses.

The mark stops affecting the order for a learner as soon as they [start the course](#my-courses).

## Planned

- A [quiz for a lecture](lesson-activities.md#planned-quizzes-for-a-lecture).
