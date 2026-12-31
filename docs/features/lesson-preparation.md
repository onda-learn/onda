---
title: Lesson preparation
type: feature
status: draft
created: 2026-12-24
updated: 2026-12-31
description: "How a member prepares a draft lesson with Mây: what Mây asks, what it writes and what it never does."
audience: [learner, admin]
shipped: true
related: [README.md, companion.md, lesson-publication.md, lesson-activities.md, lesson-media.md, daily-review.md, ../workflows/prepare-lesson-with-may.md, ../adr/0004-agent-runtime.md, ../adr/0024-agent-skills.md]
tags: [companion, may, drafts, authoring]
---

# Lesson preparation

A member prepares a lesson by talking with Mây. **Built.** [Lesson publication](lesson-publication.md) holds the rules for sharing and review. [Prepare a lesson with Mây](../workflows/prepare-lesson-with-may.md) holds the steps.

## Starting a draft

- Any active member can start a draft. "Share what you know" creates the draft and opens its conversation with Mây.
- "Share what you know" needs an AI model configured for this work. Without one, a member cannot start a new lesson in Onda.
- Each draft has its own conversation. It is private to the author.
- The author sees the draft beside the conversation, with the answer key, the flashcards, the notes and the references.
- The [sensitive topics](companion.md#sensitive-topics) and the fixed replies apply as in every conversation.

## What Mây asks and writes

### The first draft

- Mây asks three things: what the member knows, who it is for and what a learner should remember.
- Mây asks one or two questions at a time. It drafts only when it knows all three.
- Mây then writes the title, the goal, the [slides](lesson-activities.md#slides) and a quiz.
- Mây also gives the slides and the quiz a [title and a short description](lesson-activities.md#what-counts-as-an-activity).
- A first draft has 5 to 8 slides and 2 to 3 questions. The quiz [asks one of them](lesson-activities.md#questions-of-a-quiz) unless the author sets another number.
- Each question has 2 to 4 choices and one correct choice. Every choice has an explanation.
- The lesson says what the author told Mây. Mây adds no fact the author did not give. It asks when something is missing.

### On request

| The author | Mây |
| --- | --- |
| Asks for an image | Makes one [image](lesson-media.md#slide-images) for one slide. With no image model, Mây says the author can upload one. |
| Asks to make the slides or the quiz optional | Makes that part [optional](lesson-activities.md#optional-activities), or required again. |
| Asks for flashcards | Writes the lesson's [flashcards](daily-review.md#flashcards). After the first draft, Mây says once that it can. |
| Pastes source text, or asks Mây to keep something | Saves it unchanged as a [note](lesson-media.md#notes). Mây reads the notes in a later conversation. |
| Wants learners to get a text through Mây | Says that the author can add it as a [reference](lesson-media.md#references) in the draft. Mây cannot add one. |

### Written guidance

Mây follows written guidance for slides, questions and flashcards. The guidance is a product judgment. Only a part of it rests on research.

## Changing the draft

- The author changes the draft by asking Mây.
- Mây reads the current draft before each change. It reports the change in one line.
- Mây acts with the member's own rights. Onda checks each save like any other save.
- When the draft changed since Mây read it, the save fails. Mây then reads the draft again.
- A large request can take more steps than [one message allows](companion.md#what-mây-does). The reply then fails, and the changes made before it stay. The author checks the draft and asks again for the rest.
- The author can also edit the draft by hand and try it as a learner. [Changes by hand](lesson-publication.md#changes-by-hand) holds the rules.
- Mây never shares, publishes, deletes or copies a lesson.
