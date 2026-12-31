---
title: Home page
type: feature
status: draft
created: 2026-12-24
updated: 2027-01-01
description: "What a learner finds on the home page, which lesson it offers next and what it never shows."
audience: [learner]
shipped: true
related: [README.md, my-ocean.md, courses.md, daily-review.md, companion.md, learning-progress.md, ../workflows/take-lesson.md]
tags: [home, navigation, next-lesson]
---

# Home page

The home page answers one question: what do I learn today? **Built.** It opens after sign-in and after first run.

## What a learner can start from it

| Part | What the learner gets |
| --- | --- |
| Next lesson | One lesson to continue, with the learner's progress in it. It opens at the [saved position](learning-progress.md#resuming-and-reviewing). |
| [Unopened chest](my-ocean.md#course-treasures) | One tap opens it. With several, the offer leads to the list in My Ocean. |
| [Daily review](daily-review.md) | An offer while an item is due and the learner rated fewer than three today |
| [Review](learning-progress.md#resuming-and-reviewing) | The questions the learner answered. The link is always there. |
| [My courses](courses.md#my-courses) | The learner's own courses, each with its count of done stops |
| [Featured courses](#featured-courses) | Courses to try next |
| [My Ocean](my-ocean.md) | The reef with its [treasures](my-ocean.md#course-treasures), the star total and the streak |
| Mây | [Her conversation](companion.md#the-conversation-outside-lessons), when a model is configured |
| Me | The learner's profile. Their avatar opens it. |

The main navigation leads to Home, Explore, Lessons and [People](my-ocean.md#people). [Courses](courses.md#what-members-see) defines what Explore and Lessons hold.

## Which lesson comes next

Onda offers one lesson, by the first rule that fits:

1. The lesson the learner last worked on, if it is unfinished.
2. The first unfinished lesson of the course that lesson belongs to. This is the course's current stop.
3. The first unfinished published lesson. Lessons in courses come before the others.

"Last worked on" means the newest completed activity or submitted answer. A lesson that is no longer published counts as no last lesson.

With nothing left to learn, the home page says so and offers the Lessons tab. With no published lesson, it says there are none.

The [lesson summary](learning-progress.md#the-lesson-summary) uses the same rules after a finished lesson.

## What never shows

- The home page never mentions a missed day, a lost streak or a deadline.
- It shows no count of waiting review items.

If Onda cannot read the reef, the rest of the home page still works.

## Featured courses

After [My courses](courses.md#my-courses), Home offers up to eight [featured courses](courses.md#featured-courses) the learner has yet to start. Onda excludes courses already in My courses before taking the eight most recently published. If none qualify, Home omits the section.
