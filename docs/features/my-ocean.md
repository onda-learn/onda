---
title: My Ocean and learning rewards
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, learning-progress.md, courses.md, ../workflows/take-lesson.md, ../adr/0005-language-and-time.md, ../adr/0010-member-rights.md, ../data-models/public/activity-progress.md, ../data-models/public/question-attempts.md]
tags: [rewards, streak, my-ocean, reef]
---

# My Ocean and learning rewards

Each learner has My Ocean: one private reef with a coral for every lesson they finish. A star total and a streak sit beside it. After a lesson, the summary lists what that lesson earned. **Built.**

## Rules

| Rule | Value |
| --- | --- |
| Learning day | A day, in the organization's time zone, with a completed activity or a submitted answer. |
| Daily star | 1 star for the first learning of a day. |
| Lesson reward | 3 stars when the learner completes a lesson. Once per lesson. A repeat earns none. |
| Streak bonus | 3, 7, 14, 30, 90 and 365 consecutive learning days earn 3, 10, 30, 100, 300 and 1,200 stars. Each once per streak. |
| Streak | The consecutive learning days that end today or yesterday. A missed day starts a new streak at the next learning day. |
| Total | One total for the person, across standalone lessons and every course. There are no levels. |

One new lesson a day for seven days earns 41 stars: 7 daily, 21 lesson and 13 bonus.

A lesson is complete under the [progress rules](learning-progress.md#when-an-activity-counts-as-complete). It completes when its last activity does.

## What never happens

- Stars and corals never decrease. A break, a removed lesson or a rearranged course changes neither.
- Onda sends no reminder and shows no countdown, leaderboard or shared ocean.
- After a break, My Ocean welcomes the learner. It never says a streak was lost.

## The My Ocean screen

- One reef with one coral per completed lesson, oldest first. Each lesson always draws the same artwork.
- One sentence says what changed, for example "A new coral for finishing <lesson>". If the lesson was removed, the sentence names no lesson.
- The star total, the streak and the coral count show smaller than the reef, each with a text label.
- A sentence says that only the learner sees My Ocean.
- With no completed lesson, Onda invites the learner to a first lesson.
- The artwork is decorative. Every count and change is also text, in reading order.
- The reef shows 3 corals per row up to 12 corals, then 5 per row. Nothing is hidden. A very large reef grows taller. The layout is checked to 120 corals.

## The lesson summary

The summary lists the rewards earned by that completion, one line each: daily star, lesson reward, streak bonus. A line appears only when it was earned. A repeat with no reward lists none.

"That completion" is the learner's activity on this lesson, on the day of its last activity. A repeat is activity after the lesson was complete, and it counts as its own completion. The summary derives the lines from the totals up to the end of that activity, minus the totals before it began. The lines stay the same until the learner repeats the lesson.

## Who can see it

Only the learner. No other member and no admin can read another learner's stars, streak or reef through the app ([ADR-0010](../adr/0010-member-rights.md)). The installation operator has database access and could read the underlying records.

## Decisions and limits

- A learning day is any day with a completed activity or a submitted answer.
- A lesson rewards once. Totals span everything. There are no levels.
- The reward schedule above is adopted for the trial as proposed in the product requirements.
- Onda stores no star ledger. It derives stars, streak and corals from [activity progress](../data-models/public/activity-progress.md) and [question attempts](../data-models/public/question-attempts.md). A later change to the schedule therefore changes past totals. Add a ledger when the schedule must be frozen.
- A removed lesson keeps its coral and stars. Its completion is derived from the records the learner kept and the lesson's stored activities.
- The organization's time zone is one setting, `ONDA_TIME_ZONE`, an IANA name. It defaults to `UTC`. An invalid name stops My Ocean with a clear error ([ADR-0005](../adr/0005-language-and-time.md)). Changing it moves day boundaries, and so past streaks.
