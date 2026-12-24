---
title: Home page
type: feature
status: draft
created: 2026-12-24
updated: 2026-12-24
description: "What the home page shows, which lesson it offers next, where the bottom bar leads and how screens change on a wide display."
audience: [learner]
shipped: true
related: [README.md, my-ocean.md, courses.md, daily-review.md, companion.md, learning-progress.md, ../workflows/take-lesson.md]
tags: [home, navigation, bottom-bar, wide-screens]
---

# Home page

The home page is the learner's first screen, at `/`. It answers one question: what do I learn today? **Built.**

Four places lead to it: sign-in, the end of first run, the lesson summary and [My Ocean](my-ocean.md).

## What the home page shows

The greeting, the reef and the keep-learning card fit one phone screen. The review offer and the courses follow.

- At 390 × 844, these three blocks show without scrolling, with the chips and the action.
- At 360 × 640, the action still shows above the bottom bar.

### Greeting

- The learner's avatar and display name are on the left. They open the Me page.
- Mây's picture is on the right, with one short line.
- With a model configured, Mây's picture opens [her conversation](companion.md#the-conversation-outside-lessons).

The line depends on the state:

| State | Line (English) |
| --- | --- |
| Nothing learned yet | Meet Mây. |
| Learned today | Nice work today. |
| Last learned yesterday | Good to see you. |
| Two or more days without learning | Welcome back. |

- "Learned" means a [learning day](my-ocean.md#rules).
- No line mentions a missed day, a lost streak or a deadline.
- If Onda cannot read the reef, the greeting is the plain welcome.

### Reef

- The island being built is the main picture, at full content width.
- The whole picture is the link to My Ocean. Assistive technology hears its name. No label covers the reef.
- The streak and the star total sit on the reef as two small chips. Each chip has a solid background and a text label for assistive technology.
- The streak chip waits until the streak is at least one day.
- If Onda cannot read the reef, a My Ocean link replaces it. The greeting, the card and the courses stay.

[My Ocean](my-ocean.md#motion) holds how the reef moves.

### Keep-learning card

- The card shows the title of the target lesson.
- It shows the learner's progress in that lesson as text and a bar.
- One action opens the lesson at the saved position.
- The action is the only element on the screen in the primary action color.

The target is the first rule that fits:

1. The lesson the learner last worked on, if it is unfinished.
2. The first unfinished lesson of the course that lesson belongs to. This is the course's current stop.
3. The first unfinished published lesson in list order.

"Last worked on" means the newest completed activity or submitted answer. A lesson that is no longer published counts as no last lesson.

With nothing left to learn, the card says so and offers the Lessons tab. With no published lesson, it says there are none.

### Review offer

- A card beside the keep-learning card offers [today's review](daily-review.md).
- It shows while an item is due and the learner rated fewer than three today. It is absent otherwise.
- It shows no number and uses no primary action color.

### My courses

- Each of [the learner's courses](courses.md#what-members-see) is one card, below the first screen.
- The cards form a row that scrolls sideways.
- A card shows the cover or theme artwork, the title and "N of M stops done". It links to the course's [map](courses.md#course-map).
- With no course, the row is absent.

## The bottom bar

A bar fixed to the bottom edge offers Home, Explore, Lessons and Review. Each has a small icon and a text label.

| Screen | Bar |
| --- | --- |
| Home, Explore, Lessons, Review | Shows. The screen's own item is current. |
| My Ocean | Shows. Home is current. |
| Me, privacy page | Shows. No item is current. |
| A lesson, a review question, first run, sign-in | Never shows. |

- Assistive technology hears which item is current.
- Me is not in the bar. The greeting opens it.
- The bar shows no count and no badge.
- [Explore](courses.md#what-members-see) holds the courses. The [Lessons tab](courses.md#what-members-see) holds every lesson. "Back to lessons" links lead to that tab.

**Built.** From 761 px, a left rail replaces the bar. It shows the Onda mark, then the same four links in the same order. Each link has its icon and label, and the current one is marked. A screen that never shows the bar gets no rail.

## Wide screens

From 761 px, content sits beside the rail in a container of at most 1190 px. Reading and form screens use a centred column of at most 640 px.

| Screen | Layout from 761 px |
| --- | --- |
| Home | Two columns. The large reef with its chips is on the left. The greeting, the keep-learning card and the courses are on the right. The courses wrap and do not scroll sideways. |
| My Ocean | The island being built is the left column. The finished islands sit in a grid beside it. |
| Explore | The cover cards form a grid of three or four columns. |
| Lessons | The cards form a grid of two or three columns. |
| Lesson video | Centred, up to 820 px wide, with the step action below it. |
| Quiz, lesson summary | The reading column. |

At 1280 × 800, the reef and the keep-learning action show on Home without scrolling.
