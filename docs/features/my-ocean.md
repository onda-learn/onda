---
title: My Ocean and learning rewards
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "How a learner earns stars, keeps a streak and grows a private reef, and what the home page shows."
audience: [learner]
shipped: true
related: [README.md, learning-progress.md, courses.md, ../workflows/take-lesson.md, ../adr/0005-language-and-time.md, ../adr/0010-member-rights.md, ../data-models/public/activity-progress.md, ../data-models/public/question-attempts.md, ../data-models/public/review-ratings.md, daily-review.md]
tags: [rewards, streak, my-ocean, reef]
---

# My Ocean and learning rewards

Each learner has My Ocean: one private reef, drawn as islands, with one piece for every lesson they finish: a coral, plant, shell, fish or sea friend. A star total and a streak sit on it. After a lesson, the summary lists what that lesson earned. **Built.**

## Rules

| Rule | Value |
| --- | --- |
| Learning day | A day, in the organization's time zone, with a completed activity, a submitted answer or a [review rating](daily-review.md#rewards). |
| Daily star | 1 star for the first learning of a day. |
| Lesson reward | 3 stars when the learner completes a lesson. Once per lesson. A repeat earns none. |
| Review star | 1 star when the learner finishes the day's [review](daily-review.md#rewards). Once per day. |
| Streak bonus | 3, 7, 14, 30, 90 and 365 consecutive learning days earn 3, 10, 30, 100, 300 and 1,200 stars. Each once per streak. |
| Streak | The consecutive learning days that end today or yesterday. A missed day starts a new streak at the next learning day. |
| Total | One total for the person, across standalone lessons and every course. There are no levels. |

One new lesson a day for seven days earns 41 stars: 7 daily, 21 lesson and 13 bonus.

A lesson is complete under the [progress rules](learning-progress.md#when-an-activity-counts-as-complete). It completes when its last activity does. A [shared lesson](lesson-publication.md#sharing-a-lesson) earns and grows the reef like a published one.

## What never happens

- Stars and reef pieces never decrease. A break, a removed lesson or a rearranged course changes neither.
- Onda sends no reminder and shows no countdown, leaderboard or shared ocean.
- After a break, My Ocean welcomes the learner. It never says a streak was lost.

## The My Ocean screen

- The reef is a set of island scenes: a seabed with rocks, two fish, light and bubbles. Each completed lesson adds one piece, oldest first, in the next free place on the reef: a coral, plant, shell, fish or sea friend.
- Four reefs fill in order: Turtle Bay, Moonlit Passage, Peach Cove, Mint Gardens. Each holds 19 to 21 pieces. Then the cycle repeats. A new learner sees an empty Turtle Bay, already alive with rocks and two fish. A sea friend or a fish arrives every few lessons.
- Coral, plants, shells and rocks never change. The sea creatures are today's visitors: each creature place on the reef keeps its position and its slot, but a new draw picks its species and the way it faces. The draw comes from the learner, the day in the organization's time zone and the island, so it holds all day, matches on the home page and My Ocean, and changes the next day. A reef with more growth has more creatures: two at the start, then one for each creature piece earned. A place on the sea floor gets a floor creature, a large place a large swimmer and any other a small swimmer, each at its natural size. A species repeats in one reef only when its class has no other. Nothing on screen explains it.
- The island being built, the one with the newest piece, is large at the top. It gets most of the room.
- Finished islands follow below as smaller still pictures in two columns, newest first. They carry no visible words. Each is named for assistive technology, for example "Island 1, complete".
- One short sentence says what changed, for example "New from <lesson>". After a break it is the welcome-back line. If the lesson was removed, the sentence names no lesson.
- The streak and the star total sit on the reef as small chips: a flame and a number, then a star and a number. The pictures say what the numbers are, so the chips show no words. The streak chip waits for the first learning day. The count of reef pieces is text for assistive technology only, because the reef shows it. Each chip carries its meaning as text for assistive technology, for example "3 learning days in a row" and "17 stars".
- The screen holds no sentence about who can see it. That statement lives on the privacy page, linked from the profile.
- With no completed lesson, one short line invites the learner to a first lesson.
- The artwork is decorative. Every count and change is also text, in reading order.

## The home page

The learner's first screen, at `/`. It answers one question: what do I learn today? Sign-in, the end of first run, the end of a lesson (the summary) and My Ocean all lead to it. Three blocks fit one phone screen, then the review offer and the courses follow.

1. **Greeting.** The learner's avatar and display name, and one short line spoken by Mây. With a model configured, Mây's picture opens [her conversation](companion.md#the-home-conversation). The line depends on the state:

   | State | Line (English) |
   | --- | --- |
   | Nothing learned yet | Let's grow your first coral together. |
   | Learned today | Lovely work today. |
   | Last learned yesterday | Good to see you again. |
   | Two or more days without learning | Welcome back, your reef is just as you left it. |

   "Learned" means a learning day: a day with a completed activity, a submitted answer or a review rating, in the organization's time zone. No line mentions a missed day, a lost streak or a deadline. If the reef cannot be read, the greeting is the plain welcome.
2. **Reef.** The island being built is the main picture, at full content width. The streak and the star total sit on it as two small chips with a solid background, each labelled in text for assistive technology. The streak chip waits until the streak is at least one day. The whole picture is the link to My Ocean, named in text for assistive technology, so no label covers the reef. On the full My Ocean screen, a press on the picture lifts a short burst of bubbles. The burst is decorative: it takes no focus, adds no control, is not announced and does not run with the reduced-motion preference.
3. **Keep-learning card.** The target lesson's title, the learner's progress in it as text and a bar, and one action that opens it at the saved position. It is the only element on the screen in the primary action color.
4. **Review offer.** While an item is due and fewer than three were rated today, a card beside the keep-learning card offers [today's review](daily-review.md). It shows no number and uses no primary action color. It is absent otherwise.
5. **Courses.** Below the first screen, each published course is one card in a row that scrolls sideways: theme artwork, title, "N of M stops done" and a link to its [map](courses.md#course-map). With no published course the row is absent.

At 390 × 844 the greeting, the reef with its chips and the card with its action show without scrolling. At 360 × 640 the action still shows above the bottom bar.

The keep-learning target is the first rule that fits:

1. The lesson the learner last worked on, if it is unfinished. "Last worked on" is the newest completed activity or submitted answer.
2. The first unfinished lesson of the course that lesson belongs to, which is that course's current stop.
3. The first unfinished published lesson in list order.

With nothing left to learn, the card says so and offers the Lessons tab. With no published lesson, it says there are none. A lesson that is no longer published counts as no last lesson.

If the reef cannot be read, the home page shows no reef and keeps the greeting, the card and the courses. A My Ocean link replaces the reef.

### The bottom bar

A bar fixed to the bottom edge offers Home, Lessons, Review and Me, each with a small icon and a text label. Assistive technology hears the current item marked. It shows on those four screens and on My Ocean, where Home is current. It never shows inside a lesson, a review question, first run or sign-in. It shows no count and no badge.

**Built.** From 761 px the bar becomes a left rail: the Onda mark, then the same four links in the same order, each with icon and label, the current one marked. There is no bottom bar on those widths. The screens that never show the bar get no rail.

### Wide screens

From 761 px content sits in a container of at most 1190 px beside the rail. Reading and form screens use a centred column of at most 640 px.

- **Home.** Two columns. The reef is the left column, large, with its chips. The greeting, the keep-learning card and the courses stand on the right, and the courses wrap instead of scrolling sideways. At 1280 × 800 the reef and the keep-learning action show without scrolling.
- **My Ocean.** The island being built is the left column. The finished islands sit in a grid beside it.
- **Lessons.** The cards form a grid of two or three columns.
- **Lesson video.** Centred, up to 820 px wide, with the step action below it. The quiz and the summary use the reading column.

The [Lessons tab](courses.md#what-members-see) holds the full list. "Back to lessons" links lead to that tab. The lesson summary and My Ocean lead back to the home page.

### Planned: Explore in the bar, and Me from the greeting

Not built.

- The bar and the rail hold Home, Explore, Lessons and Review. [Explore](courses.md#planned-course-audience-and-my-courses) lists the courses.
- Me leaves the bar and the rail. The avatar and name in the greeting open the Me page.
- In the greeting, the learner's avatar, larger, and name sit on the left. Mây's picture and line sit on the right.
- The courses row shows only [the learner's courses](courses.md#planned-course-audience-and-my-courses), each with its cover.

## Motion

The island being built, on the home page and on My Ocean, moves gently: fish swim slowly across and back, facing the way they move; the turtle and the ray glide with a slight tilt; jellyfish rise and sink; the seahorse bobs; the octopus and crab shift sideways; corals and plants sway from their base; bubbles rise; light rays drift. Urchins, starfish and shells stay still. Each loop lasts 4 seconds or more. A turn takes well under half a second. A creature's whole swim stays inside the picture and below the chips, and a creature never hides more than a third of another at rest or swims over one that stands still. Nothing flashes. Finished islands are still.

- The moving parts are decorative. They hide from assistive technology, take no pointer and hold no text. On My Ocean they sit apart from every word and control. On the home page only the two chips sit over the reef, each on a solid background.
- Motion uses CSS transforms and opacity only. The video and quiz screens have none.
- From a lesson summary that earned a piece, My Ocean grows it in once, over about 2.4 seconds: from its base, or for a fish and a sea friend by fading and sliding in. A link that names any other lesson grows nothing.
- With the reduced-motion preference set, the reef is still and the new piece appears at once.

## The lesson summary

The summary lists the rewards earned by that completion, one line each: daily star, lesson reward, streak bonus. A line appears only when it was earned. A repeat with no reward lists none.

"That completion" is the learner's activity on this lesson, on the day of its last activity. A repeat is activity after the lesson was complete, and it counts as its own completion. The summary derives the lines from the totals up to the end of that activity, minus the totals before it began. The lines stay the same until the learner repeats the lesson.

## Who can see it

Only the learner. No other member and no admin can read another learner's stars, streak or reef through the app ([ADR-0010](../adr/0010-member-rights.md)). The installation operator has database access and could read the underlying records. The privacy page, linked from the profile, says so in plain words and covers My Ocean.

## Decisions and limits

- A learning day is any day with a completed activity or a submitted answer.
- A lesson rewards once. Totals span everything. There are no levels.
- The reward schedule above is adopted for the trial as proposed in the product requirements.
- Onda stores no star ledger. It derives stars, streak and corals from [activity progress](../data-models/public/activity-progress.md) and [question attempts](../data-models/public/question-attempts.md). A later change to the schedule therefore changes past totals. Add a ledger when the schedule must be frozen.
- A removed lesson keeps its coral and stars. Its completion is derived from the records the learner kept and the lesson's stored activities.
- The organization's time zone is one setting, `ONDA_TIME_ZONE`, an IANA name. It defaults to `UTC`. An invalid name stops My Ocean with a clear error ([ADR-0005](../adr/0005-language-and-time.md)). Changing it moves day boundaries, and so past streaks.
