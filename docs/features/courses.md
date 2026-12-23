---
title: Courses
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How a course arranges lessons into lectures, and how a learner sees their place on the course map."
audience: [learner, admin]
shipped: true
related: [README.md, lesson-activities.md, lesson-publication.md, learning-progress.md, ../workflows/take-lesson.md, ../data-models/public/courses.md]
tags: [courses, lectures, lessons]
---

# Courses

A course arranges existing lessons into an ordered path. An admin builds it, and members follow it when they choose. Members see where they stand on a map.

## How a course is built

A course has ordered lectures. A lecture has ordered lessons. A course places a lesson by reference, so the lesson itself stays unchanged. A lesson appears at most once in a course, and can belong to several courses or to none.

## What members see

**Built.** The lesson list has its own screen, the Lessons tab of the bottom bar. It shows each published course with its lectures and lessons in order. Lessons that belong to no course follow in their own list. Each lesson card shows its state: a check mark when every activity is done, "N/M" while some are, nothing before. Onda hides a lecture that has no published lesson. A lesson that is still a draft stays hidden, even inside a published course.

The [home page](my-ocean.md#the-home-page) shows each published course as one card in a sideways row, below the first screen: theme artwork, title, "N of M stops done" and a link to its map. With no published course the row is absent. The lesson being learned stays one tap from Home through the keep-learning card. Any other lesson is two taps away, through the Lessons tab.

A member opens any published lesson directly. A course never locks a lesson. A course needs no joining.

### Course map

**Built.** Each published course opens as a themed map. The Lessons tab and the home page show each course with its count of done stops and a link to its map. A course that is a draft, deleted or unknown shows a not-found state.

- Each lecture is a landmark, in order. Each published lesson is one stop on the path, in course order. A draft lesson and a lecture with no published lesson stay hidden.
- A stop is done when the member has completed every activity of its lesson, wherever they took it. Practice outside a course counts in every course that places the lesson.
- The marker stands on the first stop in course order that is not done. It moves after each completed lesson, also inside one lecture. A member can finish a later stop first, and that stop stays done.
- A lecture is a stage. A landmark is completed when every stop of its lecture is done, current when it holds the marker, and upcoming otherwise. It shows its lecture title and its place among the shown lectures, for example "2/5". Members explore ahead freely.
- Pressing a landmark shows its stage card: the lecture title, its place, each stop in order and one action. A done stop shows a check, the current stop shows the lesson's stars, and a later stop shows its number with no lock. Every row opens its lesson. The action continues the current stop when the stage holds it, and otherwise opens the stage's first stop. On a phone the card is a dialog that traps focus, closes with Escape or its close control, and returns focus to the landmark.
- One control, "My position", scrolls to the current stop. A finished course hides it.
- A member who returns to the map from the summary of a lesson they just finished sees the marker travel along the path from that stop to the new current stop, once. A reload, a link that names any other stop, and reduced motion leave the marker still. The summary links to the map of the course that holds the lesson.
- From 761 px the map has two columns. The left holds the course title, progress, the selected stage's card and the position control. The right holds the map, which scrolls on its own. Pressing a landmark changes the card instead of opening a dialog, and the pinned action is absent. All themes share the layout.
- When every stop is done, the map shows a completed state and no action that implies more work.
- One pinned action names the current lesson by its position, for example "Continue · Lesson 4", and opens it at the member's [resume point](learning-progress.md#resuming-and-reviewing). A member opens any stop at any time.
- The map fills the screen with the theme's sky. Its header holds the Onda mark, which leads Home, and the member's streak and star total, the same numbers as on [Home](my-ocean.md#the-home-page). The streak waits for the first learning day. A bar and a count show how many stops are done.
- The theme is `islands`, `mountains` or `space`. It changes the artwork and the sky only: `space` is a starry night, `islands` a sea surface with waves and drifting glints, `mountains` layered pine ridges in drifting mist. The sky moves slowly and stops under reduced motion. A theme reuses its landmarks when a course has more lectures than the theme has artwork.
- Reading and keyboard order follow course order. Each stop shows its lesson title and its position. An icon shows its state: a check, the marker or a play button. The state is also text for assistive technology. On a phone the map opens scrolled to the current stop.

The map adds no progress record. It reads the member's lesson progress ([learning progress](learning-progress.md)).

## Publication and removal

A course is a draft until an admin publishes it. An admin can change the arrangement of a published course at any time. Rearranging a course changes no lesson and no learning record.

An admin can return a published course to draft. Onda hides it from members at once and keeps its arrangement, its lessons and every learning record. Publishing it again shows it as before.

An admin can delete a course. Onda hides a deleted course and keeps its lessons.

## Planned: course audience and My courses

Not built. Today every member reads every published course. [Manage a course](../workflows/manage-course.md) holds the admin's steps.

- **Audience.** A course is for everyone or for invited members. The default is everyone.
- **Course members.** An admin adds a member to a course, one member at a time, in Supabase Studio. Adding a member to a course for everyone grants no access. It only puts the course among the member's courses.
- **Reading a course.** A member reads a published course when it is for everyone or when they are its member. Any other course appears nowhere, and its link shows the not-found state. An admin reads every course.
- **Lessons.** A lesson in no course is open to every member, as today. A lesson placed in courses is open to a member when one of those courses is for everyone or has them as a member. A draft course counts, so a draft course for invited members already hides its lessons. The author and an admin always read the lesson.
- **Unpublishing.** A course is a draft, published or unpublished. An admin unpublishes a published course and can publish it again. A course that was published never returns to draft. An unpublished course disappears for every member, and an admin still reads and changes it.
- **Lessons of a hidden course.** An unpublished course opens no lesson. Its lessons stay readable only through another course that is open to the member. To keep a lesson open, an admin takes it out of the course first.
- **Losing a course.** A member removed from a course, or whose course is unpublished, loses it at the next check. Their progress, stars, reef and review records stay. The [daily review](daily-review.md) offers no item of a lesson they cannot read, and offers it again when access returns. Nothing tells the member.
- **My courses.** The home page row shows the courses the member was added to and the courses they have started, last learned first. A course is started when one of its lessons has progress. A finished course leaves the row.
- **Cover.** A course has an optional cover image, set in Studio. Without one, the course shows its theme artwork. A member who reads the course reads its cover.
- **Explore.** A new tab of the [bar](my-ocean.md#planned-explore-in-the-bar-and-me-from-the-greeting) lists every course the member can read as cover cards. Each card shows the title and the state: not started, "N of M stops done" or finished. A search by title narrows the list. A card opens the course map.
- **Lessons tab.** It lists every lesson the member can read, in a course or not, with a search by title. Each lesson names the courses that hold it and that the member can read. A course name opens its map. The tab no longer groups lessons by course and lecture.
- **No obligation.** Being added to a course sets no deadline, no required completion and no reminder.

## Planned

- A [quiz for a lecture or a course](lesson-activities.md#planned-quizzes-for-a-lecture-or-a-course).
