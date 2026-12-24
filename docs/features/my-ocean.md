---
title: My Ocean and learning rewards
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How a learner earns stars, keeps a streak and grows a private reef, and what the My Ocean screen shows."
audience: [learner]
shipped: true
related: [README.md, home-page.md, learning-progress.md, courses.md, ../workflows/take-lesson.md, ../adr/0005-language-and-time.md, ../adr/0010-member-rights.md, ../data-models/public/activity-progress.md, ../data-models/public/question-attempts.md, ../data-models/public/review-ratings.md, daily-review.md]
tags: [rewards, streak, my-ocean, reef]
---

# My Ocean and learning rewards

Each learner has My Ocean, one private reef drawn as islands. **Built.** Every lesson they finish adds one piece: a coral, plant, shell, fish or sea friend. A star total and a streak sit on the reef. After a lesson, the summary lists what that lesson earned.

## Rules

| Rule | Value |
| --- | --- |
| Learning day | A day with a completed activity, a submitted answer or a [review rating](daily-review.md#rewards). The day follows the organization's time zone. |
| Daily star | 1 star for the first learning of a day. |
| Lesson reward | 3 stars when the learner completes a lesson. Once per lesson. A repeat earns none. |
| Review star | 1 star when the learner finishes the day's [review](daily-review.md#rewards). Once per day. |
| Streak bonus | Stars for a number of consecutive learning days, by the table below. Each once per streak. |
| Streak | The consecutive learning days that end today or yesterday. A missed day starts a new streak at the next learning day. |
| Total | One total for the person, across standalone lessons and every course. There are no levels. |

| Consecutive learning days | Bonus stars |
| --- | --- |
| 3 | 3 |
| 7 | 10 |
| 14 | 30 |
| 30 | 100 |
| 90 | 300 |
| 365 | 1,200 |

One new lesson a day for seven days earns 41 stars: 7 daily, 21 lesson and 13 bonus.

A lesson completes when its last activity does, under the [progress rules](learning-progress.md#when-an-activity-counts-as-complete). A [shared lesson](lesson-publication.md#sharing-a-lesson) earns stars and grows the reef like a published one.

## What never happens

- Stars and reef pieces never decrease. A break, a removed lesson or a rearranged course changes neither.
- Onda sends no reminder. It shows no countdown, leaderboard or shared ocean.
- After a break, My Ocean welcomes the learner. It never says a streak was lost.

## The My Ocean screen

### Islands

- The reef is a set of island scenes. Each scene is a seabed with rocks, two fish, light and bubbles.
- Each new piece takes the next free place on the reef, oldest lesson first.
- Four reefs fill in order: Turtle Bay, Moonlit Passage, Peach Cove, Mint Gardens. Then the cycle repeats.
- Each reef holds 19 to 21 pieces. A sea friend or a fish arrives every few lessons.
- A new learner sees an empty Turtle Bay, already alive with rocks and two fish.
- The island being built is the one with the newest piece. It is large, at the top, and gets most of the room.
- Finished islands follow below as smaller still pictures in two columns, newest first. They carry no visible words. Assistive technology hears a name for each, for example "Island 1, complete".
- A press on the picture lifts a short burst of bubbles. The burst is decorative. It takes no focus, adds no control and is not announced. It does not run with the reduced-motion preference.

[Wide screens](home-page.md#wide-screens) holds the layout from 761 px.

### Sea creatures

Coral, plants, shells and rocks never change. The sea creatures are today's visitors.

- Each creature place on the reef keeps its position and its slot. A new draw picks its species and the way it faces.
- The draw comes from three things: the learner, the island, and the day in the organization's time zone.
- The draw holds all day and changes the next day. It is the same on the home page and My Ocean.
- A reef has two creatures at the start. Each creature piece earned adds one.
- A place on the sea floor gets a floor creature. A large place gets a large swimmer. Any other place gets a small swimmer.
- Each creature shows at its natural size.
- A species repeats in one reef only when its class has no other.
- Nothing on screen explains the change of creatures.

### Text and counts

- One short sentence says what changed, for example "New from <lesson>". If the lesson was removed, the sentence names no lesson. After a break, the sentence is the welcome-back line.
- The streak and the star total sit on the reef as small chips: a flame and a number, then a star and a number.
- The chips show no words, because the pictures say what the numbers are. Each carries its meaning as text for assistive technology, for example "3 learning days in a row" and "17 stars".
- The streak chip waits for the first learning day.
- The count of reef pieces is text for assistive technology only, because the reef shows it.
- With no completed lesson, one short line invites the learner to a first lesson.
- The screen holds no sentence about who can see it. The privacy page holds that statement.
- The artwork is decorative. Every count and change is also text, in reading order.

## The home page

The [home page](home-page.md) shows the island being built, the streak and the star total. Its picture opens My Ocean.

## Motion

The island being built moves gently, on the home page and on My Ocean. Finished islands are still.

| Part | Movement |
| --- | --- |
| Fish | Swim slowly across and back. They face the way they move. |
| Turtle, ray | Glide with a slight tilt |
| Jellyfish | Rise and sink |
| Seahorse | Bobs |
| Octopus, crab | Shift sideways |
| Corals, plants | Sway from their base |
| Bubbles | Rise |
| Light rays | Drift |
| Urchins, starfish, shells | Stay still |

- Each loop lasts 4 seconds or more. A turn takes well under half a second. Nothing flashes.
- A creature's whole swim stays inside the picture and below the chips.
- A creature never hides more than a third of another at rest. It never swims over one that stands still.
- The moving parts are decorative. They hide from assistive technology, take no pointer and hold no text.
- On My Ocean, the moving parts sit apart from every word and control. On the home page, only the two chips sit over the reef, each on a solid background.
- Motion uses CSS transforms and opacity only. The video and quiz screens have none.
- When the learner opens My Ocean from a lesson summary that earned a piece, the piece grows in once, over about 2.4 seconds. A fish or a sea friend fades and slides in. Any other piece grows from its base.
- A link that names any other lesson grows nothing.
- With the reduced-motion preference set, the reef is still and the new piece appears at once.

## The lesson summary

- The summary lists the rewards that this completion earned, one line each: daily star, lesson reward, streak bonus.
- A line appears only when the learner earned it. A repeat with no reward lists none.
- "This completion" is the learner's activity on this lesson, on the day of its last activity.
- A repeat is activity after the lesson was complete. It counts as its own completion.
- Onda takes the totals up to the end of that activity. It subtracts the totals before the activity began. The difference gives the lines.
- The lines stay the same until the learner repeats the lesson.

## Who can see it

- Only the learner sees their stars, streak and reef. No other member and no admin can read them through the app ([ADR-0010](../adr/0010-member-rights.md)).
- The installation operator has database access and could read the underlying records.
- The privacy page says so in plain words and covers My Ocean. The profile links to it.

## Decisions and limits

- The reward schedule above is adopted for the trial, as proposed in the product requirements.
- Onda stores no star ledger. It derives stars, streak and corals from [activity progress](../data-models/public/activity-progress.md) and [question attempts](../data-models/public/question-attempts.md).
- A later change to the schedule therefore changes past totals. Add a ledger when the schedule must be frozen.
- A removed lesson keeps its coral and stars. Onda derives its completion from the records the learner kept and the lesson's stored activities.
- The organization's time zone is one setting, `ONDA_TIME_ZONE`, an IANA name. It defaults to `UTC`. An invalid name stops My Ocean with a clear error ([ADR-0005](../adr/0005-language-and-time.md)).
- A change of time zone moves day boundaries, and so past streaks.
