---
title: Lesson publication
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "Who can see a draft lesson, how its author previews it and finds it in My lessons, and what publishing it changes."
audience: [learner, admin]
shipped: false
related: [README.md, ../workflows/publish-lesson.md, lesson-activities.md, lesson-media.md]
tags: [lessons, publication, permissions]
---

# Lesson publication

A member prepares a lesson and [shares it by link](../workflows/share-lesson.md). An admin [reviews](../workflows/review-shared-lesson.md) shared lessons and publishes the good ones. An admin's own lesson is published when they share it. The pilot assumes one audience of invited members.

## From draft to published lesson

A draft belongs to its author, who can be any member. No other member and no admin can open it, read its parts or obtain playback links for its private files. The author checks it on a phone before anyone learns from it. The preview scores answers and saves no attempt and no progress.

The profile lists the author's lessons under "My lessons": the newest first, each with its title and its state. A lesson with no title yet shows a placeholder. The author shares or deletes a draft there, each after one confirmation.

A publishable lesson meets every rule below. Onda names each unmet rule when it rejects publication.

| Part | Rule |
| --- | --- |
| Lesson | Has a title and one goal. Has at least one Video or one Slides activity, and at least one Quiz. |
| Video | Has one source: an accepted link, or an uploaded file that Onda has verified. |
| Slides | Follows the slide shape: 1 to 10 slides, each with only the fields of its layout. |
| Quiz | Has at least one question. |
| Question | Has at least two choices and exactly one correct choice. Every choice has an explanation. |
 The preview follows the [activity order](lesson-activities.md) learners will see. [Supporting material](lesson-media.md) is optional.

Onda checks the admin right in the database when an admin approves a lesson or shares their own. Members with access can then open the lesson directly without joining a course.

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
- The draft screen also lists the draft's [flashcards](daily-review.md#flashcards) and [notes](lesson-media.md#notes). The form does not change them: the author asks Mây.
- "Try it as a learner" opens the draft in the learner screens. Answers are scored on the server. Onda saves no attempt, no progress, no review item and no reward.
- The draft screen lists what the saved draft still lacks, in the author's language, from the rules in the table above. It also lists an image that is missing or not ready. The Share control waits until the list is empty. While the draft is empty, the screen shows no list and no line that points to one.
- When the author changes the correct choice of a question, the form shows one line by that question: check its explanations. Onda does not rewrite them. The line goes when the author edits one of its explanations or saves.

## Sharing a lesson

- The author shares a draft that meets the rules above, after one confirmation that says the lesson can no longer change. The server checks the rules before it moves the lesson, and Onda names each unmet rule.
- The author shares from My lessons or from the draft screen, with the same confirmation and the same list of unmet rules. A slide picture counts as met only when Onda has verified the file.
- Sharing locks the lesson and gives it its own address, `/lessons/{id}`. The author copies the link, or passes it to the device's share sheet.
- Any active member who opens the link learns the lesson. It shows a "not reviewed" mark and its author's name and picture. A published lesson that a member wrote keeps showing its author, without the mark.
- A shared lesson appears in no list, search or index, and Mây does not find it. Only its author sees it, in My lessons.
- A shared lesson counts like any lesson for attempts, progress, review items and stars. Its author's own visit is a normal learner visit. Only a draft is a preview.
- Sharing a lesson of an admin who wrote it publishes the lesson at once.
- My lessons shows each lesson's state: draft, waiting for review, declined with its note, or published.

## Review

- An admin's profile shows "Lessons to review": the shared lessons that nobody declined, the oldest first, each with its title, author and day. A member who is not an admin sees no such section.
- An admin opens a waiting lesson on a review screen. It shows the lesson as a learner reads it and, for each question, the correct choice and every explanation. It also shows the [flashcards](daily-review.md#flashcards) and the [notes](lesson-media.md#notes). An admin can also open the lesson as a learner does. An admin reads no draft.
- An admin approves or declines. A decline needs a note of 1 to 500 characters, which the author reads in My lessons.
- An approved lesson is published: every member finds it, and the mark goes. A declined lesson leaves the review list, stays reachable by its link and is never published. Its author copies it into a new draft.
- Onda checks the admin right in the database on every approval, decline and removal. An admin whose right was revoked is refused, even in an open session.
- Onda sends no notice. The author sees the outcome in My lessons.

## After sharing

- A shared or published lesson does not change. Its author copies it into a new draft with its videos, transcripts, captions, slides, quiz, answer keys and images, corrects the copy and shares it. The copy has a new link. Only the author copies a lesson. After the copy, the author lands on the new draft's screen. Where no model is set for authoring, My lessons shows a short notice and the new draft in the list.
- The author removes their own shared lesson after one confirmation. Its link then opens the usual not-available screen. Members keep their records.
- An admin removes any shared or published lesson from its review screen, after one confirmation. Members keep their records.

Mây never shares, publishes or removes a lesson.
