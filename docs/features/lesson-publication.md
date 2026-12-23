---
title: Lesson publication
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-23
description: "Who can see a draft lesson, how its author previews it and finds it in My lessons, and what publishing it changes."
audience: [learner, admin]
shipped: false
related: [README.md, ../workflows/publish-lesson.md, lesson-activities.md, lesson-media.md]
tags: [lessons, publication, permissions]
---

# Lesson publication

An Onda admin can [publish a reviewed draft](../workflows/publish-lesson.md) directly to members. The pilot assumes one audience of invited members.

## From draft to published lesson

A draft belongs to its author, who can be any member. No other member and no admin can open it, read its parts or obtain playback links for its private files. The author checks it on a phone before anyone learns from it. The preview scores answers and saves no attempt and no progress.

The profile lists the author's lessons under "My lessons": the newest first, each with its title and its state. A lesson with no title yet shows a placeholder. The author deletes a draft there after one confirmation.

A publishable lesson meets every rule below. Onda names each unmet rule when it rejects publication.

| Part | Rule |
| --- | --- |
| Lesson | Has a title and one goal. Has at least one Video or one Slides activity, and at least one Quiz. |
| Video | Has one source: an accepted link, or an uploaded file that Onda has verified. |
| Slides | Follows the slide shape: 1 to 10 slides, each with only the fields of its layout. |
| Quiz | Has at least one question. |
| Question | Has at least two choices and exactly one correct choice. Every choice has an explanation. |
 The preview follows the [activity order](lesson-activities.md) learners will see. [Supporting material](lesson-media.md) is optional.

Onda checks publication permission when the admin publishes. The pilot has no separate approval queue. Members with access can then open the lesson directly without joining a course.

An admin can delete a published lesson. Onda hides a deleted lesson from admins and members, and keeps its record. Learners keep their attempts and progress for it.

## Changes after publication

Only the author edits a draft. Publication locks the title, goal, activities and supporting material. Onda rejects later edits, even from a draft form that was already open.

How future revisions affect past attempts and course references remains open. If an agent publishes content in the future, an authorized person must approve it first.

## Drafts

**Built.** Every member starts a draft from My lessons and [prepares it with Mây](companion.md#preparing-a-lesson). An admin prepares lessons the same way. The author also changes the draft by hand.

- The draft screen shows the draft as a learner reads it, with the answer key. "Edit" opens a form.
- The form changes the title, the goal, each field of a slide by its layout, and each question with its choices, its correct choice and one explanation for each choice.
- The author adds a slide of a chosen layout, deletes it, and moves it up or down. The same for questions. There is no drag.
- A field stops at its limit and shows a count as the author nears it: a title 80 characters, a point 140, 5 points, 10 slides, 2 to 4 choices. The server refuses anything past a limit.
- A save sends only what changed, with the version the form read. When the draft changed in the meantime, the form says so and reloads the draft. A field the author touched keeps their text, and the others take the new one.
- The form is read-only while Mây writes, and editable again when Mây is done.
- "Try it as a learner" opens the draft in the learner screens. Answers are scored on the server. Onda saves no attempt, no progress, no review item and no reward.
- The draft screen lists what the saved draft still lacks, in the author's language, from the rules in the table above. It also lists an image that is missing or not ready.

## Planned: every member shares lessons

### Sharing

- The author shares a draft that meets the publication rules. Onda names each unmet rule.
- Sharing locks the lesson and gives it a link. Any member who opens the link can learn it.
- A shared lesson shows a "not reviewed" mark and its author's name and picture. It appears in no list and no search.
- A shared lesson counts like any lesson for progress, stars and review.
- Sharing sends the lesson to the admins for review. Sharing an admin's own lesson publishes it at once.

### Review

- Each admin sees the shared lessons that wait, the oldest first.
- An admin opens a waiting lesson as a learner does, and also sees each question's correct answer and explanations.
- An admin approves or declines. A decline needs a note of at most 500 characters, which the author reads.
- An approved lesson is published: every member finds it, and the mark goes. A declined lesson stays reachable by its link and is never published.
- The author sees the state of each of their lessons: draft, waiting for review, declined with its note, or published.

### After sharing

- A shared or published lesson does not change. Its author copies it into a new draft, corrects the copy and shares it. The copy has a new link.
- The author can remove their own shared lesson. An admin can remove any shared or published lesson. Learners keep their records.

Mây never shares, publishes or removes a lesson.
