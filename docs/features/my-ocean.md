---
title: My Ocean and learning rewards
type: feature
status: draft
created: 2026-12-21
updated: 2027-01-01
description: "How a learner earns stars, keeps a streak, grows a reef and collects course treasures, what other members see of them, and how the list of people is ordered."
audience: [learner]
shipped: true
related: [README.md, home-page.md, learning-progress.md, courses.md, ../workflows/take-lesson.md, ../adr/0005-language-and-time.md, ../adr/0010-member-rights.md, ../data-models/public/activity-progress.md, ../data-models/public/question-attempts.md, ../data-models/public/review-ratings.md, daily-review.md]
tags: [rewards, streak, my-ocean, reef]
---

# My Ocean and learning rewards

Each learner has My Ocean, one reef of their own. **Built.** Every lesson they finish adds one piece: a coral, plant, shell, fish or sea friend. My Ocean also shows the learner's star total and streak.

## Rules

| Rule | Value |
| --- | --- |
| Learning day | A day with a completed activity, a submitted answer or a [review rating](daily-review.md#rewards). The day follows the organization's time zone. |
| Daily star | 1 star for the first learning of a day. |
| Lesson reward | 3 stars when the learner completes a lesson. Once per lesson. A repeat earns none. |
| Review star | 1 star when the learner finishes the day's [review](daily-review.md#rewards). Once per day. |
| Streak bonus | Stars for a number of consecutive learning days, by the table below. Each once per streak. |
| Streak | The consecutive learning days that end today or yesterday. A missed day starts a new streak at the next learning day. Onda shows no streak before the first learning day. |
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

A lesson completes when its last required activity does, under the [progress rules](learning-progress.md#when-an-activity-counts-as-complete). A [shared lesson](lesson-publication.md#sharing-a-lesson) earns stars and grows the reef like a published one.

## What never happens

- Stars and reef pieces never decrease. A break, a removed lesson or a rearranged course changes neither.
- Onda sends no reminder. It shows no countdown.
- After a break, My Ocean welcomes the learner. It never says a streak was lost.

## How the reef grows

- The reef is a set of islands. Each new piece takes the next free place, oldest lesson first.
- Four islands fill in order: Turtle Bay, Moonlit Passage, Peach Cove, Mint Gardens. Then the cycle repeats.
- Each island holds 19 to 21 pieces. A sea friend or a fish arrives every few lessons.
- A new learner starts with a Turtle Bay that holds no earned piece. Two fish already live there.
- My Ocean names the lesson that added the newest piece. If that lesson was removed, it names no lesson.
- Corals, plants and shells never change. The fish and sea friends change each day, in the organization's time zone. Their number stays the same until the learner earns another.

## The lesson summary

- The summary lists the rewards that this completion earned: daily star, lesson reward, streak bonus.
- It lists a reward only when the learner earned it. A repeat with no reward lists none.
- "This completion" is all the learner's activity on this lesson, on the [learning day](#rules) they completed it. A retry later that day belongs to it, so the rewards stay listed.
- A repeat is activity on this lesson on a later learning day. A retry just after midnight, in the organization's time zone, is a repeat.
- An answer counts for the lesson that its question comes from, wherever the learner gives it. An answer in the [course quiz](courses.md#course-quiz) or in [Review](learning-progress.md#resuming-and-reviewing) on a later day is therefore a repeat of that lesson.
- The summary lists a repeat's own rewards: the daily star when the day is new, and a streak bonus when that day reaches one. It never lists the lesson reward.
- The summary lists no reward that another lesson earned.
- The listed rewards stay the same until the learner repeats the lesson.

[Practice and progress](learning-progress.md#the-lesson-summary) says what the summary leads to.

## Who can see it

- Every active member can see the avatar and the [name](#people) of every other active member.
- Every active member can see the reef and the opened treasures of every other active member. There is no setting for this.
- Only the learner sees their stars, their streak, their unopened chests and the date of each treasure. An admin sees no more than any other member.
- A visitor sees no lesson name and no course name.
- The size of a reef still tells a visitor roughly how many lessons the learner finished.
- The installation operator has database access and could read the underlying records.
- The privacy page says so in plain words and covers My Ocean. The profile links to it.

## People

**Built.** People lists the active members of the organization. A member opens it from the main navigation or from My Ocean.

- Each person shows their avatar, their name and up to 16 of their newest opened treasures.
- The name is the nickname. Without a nickname, it is the display name.
- The person with the most opened treasures comes first. People with the same number follow in order of name. Onda shows no rank and no number.
- A member finds themself in the list too.
- Choosing a person opens their reef with all their opened treasures. Choosing oneself opens My Ocean.
- A person who has not entered a name yet is not in the list.
- A suspended or removed member is not in the list. Their ocean cannot be opened.

## Decisions and limits

- The reward schedule above is adopted for the trial, as proposed in the product requirements.
- A later change to the schedule also changes past totals.
- A removed lesson keeps its reef piece and stars. Onda derives its completion from the records the learner kept and the lesson's stored activities.
- The organization has one time zone for all members. The operator chooses it.
- A change of time zone moves day boundaries, and so past streaks.

## Course treasures

Onda reserves one treasure for every published [course the learner finishes](courses.md#course-map) and can read. This includes courses already finished when the collection becomes available. One lesson can finish several courses. Neither a correct answer nor a course quiz is required.

- Each chest holds a different item until all 36 are reserved. Then a new set of 36 begins. An item can appear again in a later set.
- The chest is offered as soon as the learner finishes the course, or after the [course quiz](courses.md#when-the-quiz-opens) when the course has one. One tap [opens it](../workflows/collect-treasure.md).
- An unopened chest never expires. The [home page](home-page.md#what-a-learner-can-start-from-it) offers it until the learner opens it. Repeating a course or reopening its chest earns nothing extra.
- Onda celebrates briefly, with a sound, when the chest opens. A later visit to the treasure does not celebrate again.
- The 20 treasures opened last lie on the reef floor, on the home page and in My Ocean. My Ocean lists every treasure and unopened chest.
- My Ocean keeps the treasure and the date Onda reserved it through course changes, removal and loss of access. It shows the course only while the learner can open its published map.
