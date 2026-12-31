---
title: Practice and progress
type: feature
status: draft
created: 2026-12-21
updated: 2027-01-01
description: "How a learner moves through a lesson, gets feedback, what the summary leads to, and how they resume and review."
audience: [learner, admin]
shipped: true
related: [README.md, lesson-activities.md, courses.md, home-page.md, my-ocean.md, ../workflows/take-lesson.md, ../workflows/review-lesson.md, ../adr/0010-member-rights.md, ../adr/0045-learning-counts.md]
tags: [learning, feedback, progress]
---

# Practice and progress

**Built.** Members choose a published lesson and can stop at any time. Leaving creates no overdue work.

A member who opens a [shared lesson](lesson-publication.md#sharing-a-lesson) by its link learns it like a published one. Onda stores its attempts, progress and review items.

The author of a draft can try it as a learner. Onda scores each answer and stores no attempt and no progress.

## What the learner sees next

| Event | Onda response |
| --- | --- |
| A video ends just before a quiz | Open the first question immediately. |
| A video ends before another video | Offer to play the next video. |
| Nothing follows, but a required activity is incomplete | The button to go on names it: finish the video, the slides or the quiz. A video that is all that is left offers no such button until it counts as complete. A video that plays to its end leads there by itself, and Onda says why there. |
| The learner finishes an activity they had skipped | Lead to the next incomplete activity. A quiz they already completed does not open again. |
| The next activity is [optional](lesson-activities.md#optional-activities) | Lead to it in its place, and say that it is optional. The learner can skip it. |
| Playback pauses or fails | Keep the activity incomplete. After a failure, offer Retry. |
| The learner submits an answer | The server scores the answer. Explain why the choice was correct or incorrect. The response holds the explanation of the chosen choice only. |
| The answer is right | Celebrate briefly, with a sound. |
| The answer is wrong | Respond briefly, with a soft and friendly sound. |
| The learner reads quiz feedback | After a wrong answer, the learner can try again, go back to the Video or Slides before the quiz, or continue. They cannot continue when this quiz is all that is left. After a right one, they continue. |
| The connection drops on Check | Keep the choice. Retry sends the same attempt, so the server stores it once. |
| A progress save fails | Say so. Retry saving, with no new attempt. |
| The final activity ends | Show the [lesson summary](#the-lesson-summary) when every required activity is complete. Earlier quizzes do not end the lesson. |

## When an activity counts as complete

| Item | Complete when |
| --- | --- |
| Video | Playback reaches 90% of its length. The video plays on to its end. |
| Slides | The learner reaches the last slide. |
| Quiz | The learner has answered as many different questions correctly as the quiz [asks](lesson-activities.md#questions-of-a-quiz). Correct answers from an earlier visit count. |
| Lesson | Every required activity is complete. |

An [optional activity](lesson-activities.md#optional-activities) completes by the same rules. It never counts toward the lesson, and Onda never sends a learner back to it. Completing one counts as learning that day.

A learner can move the video forward. Reaching 90% that way counts too.

A wrong answer never blocks the next activity, but the quiz stays incomplete. A learner can retry a question without limit, and Onda keeps every attempt. A Quiz gives no score.

A learner can reach the right answer by trying each choice. Onda shows the result of each attempt and makes no claim of mastery.

A completed activity stays complete. A later wrong answer does not reopen a quiz.

A learner can open any activity of a lesson in any order. A learner who opens a Quiz before the video reaches 90% leaves that Video incomplete.

Onda has not tested these rules with learners.

## The lesson summary

The summary appears only when every required activity is complete. It lists the [rewards](my-ocean.md#the-lesson-summary) and leads to one next step. The first row that fits decides the step:

| Situation | What leads |
| --- | --- |
| This completion finished the course, and the course [offers its quiz](courses.md#when-the-quiz-opens) | The course quiz |
| This completion finished the course, the course offers no quiz and its [chest](my-ocean.md#course-treasures) is unopened | The chest |
| A lesson is left to learn | The lesson chosen by the [home page's rules](home-page.md#which-lesson-comes-next), with the lesson just finished as the last one |
| Every listed lesson is finished | The home page. The summary says that nothing is left. |
| Onda cannot read the lessons, no lesson is listed, or the author previews a draft | The home page. The summary says nothing about what is left. |

- The home page is always one tap away. Nothing starts by itself.
- The summary also offers to [learn the lesson again](#learning-a-lesson-again).
- When the next lesson is outside the course, the summary calls it a suggestion.
- When the learner skipped ahead, the lesson to learn can come before the one just finished. The summary then says that it is still to learn in the course.
- The summary shows the lesson's course, its done stops and a link to its [map](courses.md#course-map). When several courses hold the lesson, the first one in the lesson list counts. The next lesson follows the same course.
- While a course that holds the lesson has an unopened chest, the summary links to it, also when something else leads.
- The summary announces a finished course only after the completion that finished it. Like the rewards, the announcement stays until the learner repeats that lesson. An answer in the [course quiz](courses.md#course-quiz) on a later day is such a [repeat](my-ocean.md#the-lesson-summary). The course's other lessons do not announce it.
- After a shared lesson that is in no listed course, the summary shows no course and suggests a lesson.

## Resuming and reviewing

Onda saves progress by activity. [Resuming](../workflows/take-lesson.md) brings the member back to the step they reached.

- Resuming opens the activity after the furthest one the learner completed.
- A learner with no completed activity starts at the first.
- If only later activities are complete, resuming opens the first incomplete required one.

[Review](../workflows/review-lesson.md) lists the lessons with the learner's attempts and the questions they answered. The learner's earlier answer stays hidden until they choose to see it. A correct retry alone does not establish that they can apply the idea in a new situation.

### Learning a lesson again

A learner can learn a finished lesson again at any time.

- Opening a finished lesson starts it at the first activity. "Learn again" on the summary does the same.
- Onda keeps no place in a repeat. A learner who leaves it starts at the first activity next time.
- The lesson stays complete, in every course that holds it.
- Finishing a video or slides again earns nothing and does not count as learning that day. Onda records only the [version](#when-a-lesson-is-updated) of the lesson. A new quiz answer counts.
- A Quiz opens with a [new draw](lesson-activities.md#questions-of-a-quiz).
- My Ocean says what a [repeat](my-ocean.md#the-lesson-summary) earns.

### When a lesson is updated

**Built.** An author can [update](lesson-publication.md#updating-a-lesson) a lesson that members already learned.

- Onda records in which version a member last completed each activity.
- A member who finished the lesson stays finished, in every course that holds it. They keep their stars and reef pieces, and the update earns nothing.
- When that member opens the lesson again, Onda says that it changed. The message goes once they complete an activity in the new version.
- A member who is under way continues in the new version. Activities and questions that did not change still count. A replaced activity is open again.
- When an update makes an activity optional, a member who completed the others has finished the lesson.
- A Quiz that the member completed stays complete, even when all its questions changed.
- When the member's place no longer exists, Onda opens their next open activity, or the summary when none is open.
- A changed question is a new question. Onda keeps the member's answers to the old one, and asks the old one nowhere.
- The new version's flashcards enter the [daily review](daily-review.md) of the members who finished the lesson.

## Who sees learning

Only the learner can see their position, answers and results. Other members, including admins, cannot view them. [My Ocean](my-ocean.md#who-can-see-it) says what others see of a reef and its treasures. An author and a course owner get [counts](#counts) only. The installation operator has database access and could read every record. The privacy page, linked from the profile, tells learners this and names the counts.

### Counts

**Built.** Onda has no screen for the counts yet.

- A lesson's author and an admin see how many members started the lesson and how many finished it.
- A member started a lesson when they completed one of its activities.
- A course's owner and an admin see how many members started the course and how many finished it. [Courses](courses.md#my-courses) say when a member started or finished a course.
- They also see how many members finished each lesson of the course.
- For a course for invited members, the counts cover the members on its list, and include the size of the list. For a course for everyone, they cover every member.
- A count names no member and no date.
- Onda hides every started and finished count while fewer than five members started. An admin gets the same answer.
- A count can still tell of a member. When every member on a course's list finished, the owner knows it of each one. An owner who removes a member and counts again can work out that member's finished lessons.
- A member who left the organization still counts.

### Return counts

An organization can measure how many learners return. It uses counts only, never one learner's records. The operator gets two counts: members who learned on one day, and members who learned on two or more days. A day of [daily review](daily-review.md) counts like a day with a quiz answer. See the [member rights decision](../adr/0010-member-rights.md).
