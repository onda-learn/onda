---
title: Lesson publication
type: feature
status: draft
created: 2026-12-21
updated: 2026-12-31
description: "Who can see and change a draft lesson, who reads a shared lesson, how an admin reviews it, and how an author updates it after sharing."
audience: [learner, admin]
shipped: true
related: [README.md, ../workflows/publish-lesson.md, ../workflows/share-lesson.md, ../workflows/update-lesson.md, ../adr/0044-member-courses-and-lesson-readers.md, courses.md, lesson-activities.md, lesson-media.md]
tags: [lessons, publication, permissions]
---

# Lesson publication

A member prepares a lesson and [shares it by link](../workflows/share-lesson.md). An admin [reviews](../workflows/review-shared-lesson.md) shared lessons and publishes the good ones. An admin's own lesson is published when they share it. **Built.**

## From draft to published lesson

### Who can see a draft

- A draft belongs to its author. Any active member can be an author.
- No other member and no admin can open a draft or read its parts. They get no playback links for its private files. The one exception is an [update](#updating-a-lesson) that its author sent: an admin reads it.

### My lessons

- The author finds every lesson they wrote under "My lessons" in their profile. Their agent can list them too.
- Each lesson is a draft, waiting for review, declined or published. A declined lesson shows the admin's note.
- An open [update](#updating-a-lesson) has its own line. A lesson that was updated shows its version number.
- The author shares or deletes a draft there. Onda asks for confirmation first.

The author can learn [how many members started and finished](learning-progress.md#counts) a lesson. Onda has no screen for it yet.

### Publication rules

A publishable lesson meets every rule below. Onda names each unmet rule when it refuses to share a lesson.

| Part | Rule |
| --- | --- |
| Lesson | Has a title and one goal. Has at least one Video or one Slides activity, and at least one Quiz. At least one activity is not [optional](lesson-activities.md#optional-activities). |
| Video | Has one source: an accepted link, or an uploaded file that Onda has verified. |
| Slides | Follows the slide shape: 1 to 10 slides, each with only the fields of its layout. |
| Slide picture | When a slide has one, its file is one that Onda has verified. |
| Quiz | Has at least one question. |
| Question | Has at least two choices and exactly one correct choice. Every choice has an explanation. |

[Notes](lesson-media.md#notes), [references](lesson-media.md#references) and [flashcards](daily-review.md#flashcards) are optional.

### Published lessons

- Every member finds a published lesson. They do not need to join a course first.
- A published lesson belongs to the organization's lessons. Any member can [place it in a course](courses.md#lessons-in-a-course) they own.
- An admin can remove a published lesson. [Removing a lesson](#removing-a-lesson) holds the rules.

## Drafts

Any active member starts a draft with "Share what you know" and [prepares it with Mây](lesson-preparation.md). An admin prepares lessons the same way.

- A new draft holds no activity. Slides or a quiz appear with the first save that has slides or questions.
- Only the author changes a draft. An admin has no extra right on another member's draft.
- The draft includes its [flashcards](daily-review.md#flashcards) and [notes](lesson-media.md#notes), and the author changes them by asking Mây.
- The author can try the draft as a learner, in the [activity order](lesson-activities.md) learners will see. Onda scores the answers. It saves no attempt, no progress, no review item and no reward.
- Onda tells the author what the saved draft still lacks, by the [publication rules](#publication-rules). The author cannot share the draft until it lacks nothing.

### Changes by hand

The author can change these parts without Mây:

- the title and the goal;
- the slides: add one of a chosen layout, delete it, reorder it, and change each field of its layout;
- the questions: add, delete or reorder them, and change the question, its choices, the correct choice and the explanation of each choice;
- whether the slides or the quiz are [optional](lesson-activities.md#optional-activities);
- the [references](lesson-media.md#references): add, change or remove one.

The author cannot edit by hand while Mây writes. When the author changes the correct choice, Onda asks them to check the explanations. Onda does not rewrite them.

Onda refuses a save that goes past a limit:

| Item | Limit |
| --- | --- |
| Lesson title | 120 characters |
| Slide title | 80 characters |
| Point on a slide | 140 characters |
| Points on a slide | 5 |
| Slides | 10 |
| Choices of a question | 2 to 4 |

A save fails when the draft changed in the meantime. The author keeps the text they wrote and can save again.

### Changes through an agent

An author can write a whole draft through [their own agent](agent-access.md).

- The agent can change every part: the title, the goal, the language, the activities, the flashcards, the notes and the references.
- A draft can hold several Videos, one Slides and one Quiz, in the order that the author wants. The author can then still change every slide and question by hand or with Mây.
- A part that the agent leaves out stays as it is.
- Onda names each part that goes past a limit and saves nothing of that change.
- Onda refuses a question that breaks a [publication rule](#publication-rules). Any other unmet rule stays open until the author shares.
- The agent cannot save while Mây writes the draft.
- A save fails when the draft changed since the agent read it.
- A shared or published lesson changes only through an [update](#updating-a-lesson). The agent can start one.

## Sharing a lesson

- The author shares a draft that meets the [publication rules](#publication-rules). Onda checks the rules first.
- A lesson that is not finished stays a draft. Nobody shares a draft.
- After sharing, Onda refuses every edit from a draft that was still open. The author changes the lesson through an [update](#updating-a-lesson).
- The shared lesson has its own link. The author passes it on.
- When an admin shares a lesson they wrote, Onda publishes it at once.

### What members see

- A member reads a shared lesson only after they accepted its share. A member who has the link accepts for themself.
- Before they accept, the member sees the lesson's title, its goal and its author, and nothing else of it.
- The author does not choose the readers and cannot remove one. The number of readers has no limit.
- A member of a [course for invited members](courses.md#reading-a-lesson) reads the shared lessons of that course without accepting each one.
- The author and admins read a shared lesson without accepting.
- Onda has no screen for accepting yet. Until it has one, opening the link accepts the share.
- A shared lesson is labelled "Not reviewed yet". It also shows its author's name and picture.
- A published lesson that a member wrote keeps showing its author, without the label.
- A shared lesson appears in no list or search for other members. Mây does not find it. Its author sees it in My lessons. Admins see it in their review list while it waits.
- A shared lesson counts like any lesson for attempts, progress, review items and stars.
- The author's own visit to a shared lesson is a normal learner visit. Only a draft is a preview.

## Review

- Admins find the shared lessons and the [updates](#updating-a-lesson) that wait under "Lessons to review" in their profile, the oldest first. No other member has this list. An admin can also review through [their own agent](agent-access.md#what-an-agent-can-do).
- An admin reads the lesson with the correct choice and every explanation of each question. They can also open it as a learner does.
- The admin also sees the lesson's [flashcards](daily-review.md#flashcards) and [references](lesson-media.md#references), and the author's [notes](lesson-media.md#notes).

An admin approves or declines:

| Decision | Result |
| --- | --- |
| Approve | The lesson is published. The label "Not reviewed yet" goes. |
| Decline | The admin writes a note of 1 to 500 characters. The author reads it in My lessons. The lesson leaves the review list. Its link still works. Its author can [update](#updating-a-lesson) it, and it then waits for review again. |

- Onda checks the admin right on every approval, decline and removal.
- Onda refuses a member whose admin right was revoked, even in an open session. The member reads that they can no longer review, and stays signed in. A lesson they share afterwards waits for review. A lesson that already waits stays in the list for the other admins.
- Onda sends no notice. The author sees the outcome in My lessons.

## After sharing

### Updating a lesson

The author [updates](../workflows/update-lesson.md) a shared or published lesson in place. The link, the readers and the places in courses stay. **Built.**

- Only the author starts an update. It is a draft with the lesson's current content, and the rules for [drafts](#drafts) apply to it.
- A lesson has one open update at a time.
- Onda's own screens for an update need an AI model, like those of any draft. An author updates [through an agent](#changes-through-an-agent) without one.
- Learners see the current version until the update takes effect. They then see the whole new version.
- An update meets the [publication rules](#publication-rules) before it takes effect.

| Lesson | Who sends the update | When it takes effect |
| --- | --- | --- |
| Waits for review, or declined | A member or an admin | At once |
| Published | An admin who wrote the lesson | At once |
| Published | A member who wrote the lesson | When an admin approves it |

- A declined lesson waits for review again after its update.
- An admin sees an update only after the author sent it. They approve or decline it as they do a lesson.
- An admin approves or declines the content that they read. When the author changes an update that waits, it leaves the review list until they send it again.
- A declined update keeps the admin's note. The lesson stays as it is, and the author can correct the update and send it again.
- The author can delete an open update. The lesson stays as it is.
- Each update that takes effect gives the lesson the next version number: 1, 2, 3. Onda keeps no old version to go back to.

[Practice and progress](learning-progress.md#when-a-lesson-is-updated) says what an update means for learners.

### Copying a lesson

- Only the author copies a lesson. The lesson must be shared or published.
- The copy holds the videos, transcripts, captions, slides, images, quiz, answer keys, flashcards, notes and references.
- The copy is a new draft with a new link. The first lesson stays as it is.
- Copying needs no AI model. Without one, the new draft waits in My lessons and the author cannot open it.

### Removing a lesson

- The author removes their own shared lesson. They cannot remove a published one.
- An admin removes any shared or published lesson.
- Onda asks for confirmation first. The lesson's link then stops working for everyone. An open update is deleted with it.
- Onda keeps the lesson's record. Members keep their attempts and progress. Onda has no way to bring the lesson back.

Mây never shares, publishes or removes a lesson.

## Planned: flashcards and notes by hand

The author changes a draft's [flashcards](daily-review.md#flashcards) and [notes](lesson-media.md#notes) in the draft form, without asking Mây.

- The author adds, changes, reorders and removes a flashcard. The limits stay: 10 flashcards, 200 characters on the front and 500 on the back.
- The author removes a note.
- The save follows the rules of [changes by hand](#changes-by-hand).
