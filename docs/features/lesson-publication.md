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

### Who can see a draft

- A draft belongs to its author. Any member can be an author.
- No other member and no admin can open a draft or read its parts. They get no playback links for its private files.
- The author checks the draft on a phone before anyone learns from it.
- The preview follows the [activity order](lesson-activities.md) learners will see.

### My lessons

- The author's profile lists their lessons under "My lessons", the newest first.
- Each lesson shows its title and its state. A lesson with no title yet shows a placeholder.
- The state is draft, waiting for review, declined with its note, or published.
- The author shares or deletes a draft there. Each action needs one confirmation.

### Publication rules

A publishable lesson meets every rule below. Onda names each unmet rule when it rejects publication.

| Part | Rule |
| --- | --- |
| Lesson | Has a title and one goal. Has at least one Video or one Slides activity, and at least one Quiz. |
| Video | Has one source: an accepted link, or an uploaded file that Onda has verified. |
| Slides | Follows the slide shape: 1 to 10 slides, each with only the fields of its layout. |
| Slide picture | When a slide has one, its file is one that Onda has verified. |
| Quiz | Has at least one question. |
| Question | Has at least two choices and exactly one correct choice. Every choice has an explanation. |

[Supporting material](lesson-media.md) is optional.

### Published lessons

- Onda checks the admin right in the database when an admin approves a lesson or shares their own.
- Members with access can open a published lesson directly. They do not need to join a course.
- An admin can delete a published lesson. Onda hides it from admins and members, and keeps its record.
- Learners keep their attempts and progress for a deleted lesson.

## Changes after publication

- Only the author edits a draft.
- Publication locks the title, goal, activities and supporting material.
- Onda rejects later edits, even from a draft form that was already open.

## Drafts

**Built.** Every member starts a draft from My lessons and [prepares it with Mây](lesson-preparation.md). An admin prepares lessons the same way. The author also changes the draft by hand.

### The draft screen

- The screen shows the draft as a learner reads it, with the answer key.
- It also lists the draft's [flashcards](daily-review.md#flashcards) and [notes](lesson-media.md#notes). The form does not change them. The author asks Mây.
- "Edit" opens the form.
- "Try it as a learner" opens the draft in the learner screens. The server scores the answers. Onda saves no attempt, no progress, no review item and no reward.

The screen lists what the saved draft still lacks, in the author's language:

- The list follows the [publication rules](#publication-rules). It also names an image that is missing or not ready.
- The Share control waits until the list is empty.
- While the draft is empty, the screen shows no list and no line that points to one.

### The form

- The form changes the title, the goal, the slides and the questions.
- For a slide, it changes each field of the slide's layout.
- For a question, it changes the choices, the correct choice and one explanation for each choice.
- The author adds a slide of a chosen layout, deletes it, and moves it up or down. Questions work the same way. There is no drag.
- The form is read-only while Mây writes. The author can edit again when Mây is done.

A field stops at its limit. It shows a count as the author nears the limit. The server refuses anything past a limit.

| Item | Limit |
| --- | --- |
| Title | 80 characters |
| Point | 140 characters |
| Points | 5 |
| Slides | 10 |
| Choices of a question | 2 to 4 |

### Saving

- A save sends only what changed, with the version the form read.
- When the draft changed in the meantime, the form says so and reloads the draft.
- A field the author touched keeps their text. The other fields take the new text.

### A new correct choice

- When the author changes the correct choice, the form shows one line by that question. The line asks the author to check its explanations.
- Onda does not rewrite the explanations.
- The line goes when the author edits one of those explanations or saves.

## Sharing a lesson

- The author shares a draft that meets the [publication rules](#publication-rules).
- They share from My lessons or from the draft screen. Both show the same confirmation and the same list of unmet rules.
- The one confirmation says that the lesson can no longer change.
- The server checks the rules before it moves the lesson.
- Sharing locks the lesson and gives it its own address, `/lessons/{id}`.
- The author copies the link, or passes it to the device's share sheet.
- When an admin shares a lesson they wrote, Onda publishes it at once.

### What members see

- Any active member who opens the link learns the lesson.
- A shared lesson shows a "not reviewed" mark. It also shows its author's name and picture.
- A published lesson that a member wrote keeps showing its author, without the mark.
- A shared lesson appears in no list, search or index. Mây does not find it. Only its author sees it, in My lessons.
- A shared lesson counts like any lesson for attempts, progress, review items and stars.
- The author's own visit to a shared lesson is a normal learner visit. Only a draft is a preview.

## Review

- An admin's profile shows "Lessons to review". A member who is not an admin sees no such section.
- The section lists the shared lessons that nobody declined, the oldest first. Each shows its title, author and day.
- An admin opens a waiting lesson on a review screen. The screen shows the lesson as a learner reads it. For each question, it shows the correct choice and every explanation.
- An admin can also open the lesson as a learner does.
- An admin reads no draft.

An admin approves or declines:

| Decision | Result |
| --- | --- |
| Approve | The lesson is published. Every member finds it. The "not reviewed" mark goes. |
| Decline | The admin writes a note of 1 to 500 characters. The author reads it in My lessons. The lesson leaves the review list and is never published. Its link still works. Its author copies it into a new draft. |

- Onda checks the admin right in the database on every approval, decline and removal.
- Onda refuses an admin whose right was revoked, even in an open session.
- Onda sends no notice. The author sees the outcome in My lessons.

## After sharing

A shared or published lesson does not change. To correct it, its author copies it into a new draft, corrects the copy and shares it.

### Copying a lesson

- Only the author copies a lesson.
- The copy holds the videos, transcripts, captions, slides, quiz, answer keys and images.
- The copy has a new link.
- After the copy, the author lands on the new draft's screen.
- Where no model is set for authoring, My lessons shows a short notice and the new draft in the list.

### Removing a lesson

- The author removes their own shared lesson after one confirmation. Its link then opens the usual not-available screen.
- An admin removes any shared or published lesson from its review screen, after one confirmation.
- Members keep their records in both cases.

Mây never shares, publishes or removes a lesson.

## Planned: revisions and publication by an agent

- How future revisions affect past attempts and course references remains open.
- If an agent publishes content in the future, an authorized person must approve it first.
