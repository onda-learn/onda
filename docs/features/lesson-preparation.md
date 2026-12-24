---
title: Lesson preparation
type: feature
status: draft
created: 2026-12-24
updated: 2026-12-24
description: "How a member prepares a draft lesson with Mây: what Mây asks, what it writes and what it never does."
audience: [learner, admin]
shipped: true
related: [README.md, companion.md, lesson-publication.md, lesson-activities.md, lesson-media.md, daily-review.md, ../workflows/prepare-lesson-with-may.md, ../adr/0004-agent-runtime.md, ../adr/0024-agent-skills.md]
tags: [companion, may, drafts, authoring]
---

# Lesson preparation

A member prepares a lesson by talking with Mây. **Built.** [Lesson publication](lesson-publication.md) holds the rules for sharing and review. [Prepare a lesson with Mây](../workflows/prepare-lesson-with-may.md) holds the steps.

## Starting a draft

- "Share what you know" shows on the home page and in "My lessons". It creates a draft and opens its conversation.
- Each draft has its own conversation with Mây. The conversation opens with one fixed line.
- The conversation is private to the author.
- The [sensitive topics](companion.md#sensitive-topics) and the fixed replies apply as in every conversation.
- With no AI model configured for this work, "Share what you know" does not show.

## What Mây asks and writes

### The first draft

- Mây asks three things: what the member knows, who it is for and what a learner should remember.
- Mây asks one or two questions at a time. It drafts only when it knows all three.
- Mây then writes the title, the goal, the [slides](lesson-activities.md#slides) and a quiz.
- A first draft has 5 to 8 slides and 2 to 3 questions.
- Each question has 2 to 4 choices and one correct choice. Every choice has an explanation.
- The lesson says what the author told Mây. Mây adds no fact the author did not give. It asks when something is missing.

### On request

| The author | Mây |
| --- | --- |
| Asks for an image | Makes one [image](lesson-media.md#slide-images) for one slide. With no image model, Mây says the author can upload one. |
| Asks for flashcards | Writes the lesson's [flashcards](daily-review.md#flashcards). After the first draft, Mây says once that it can. |
| Pastes source text, or asks Mây to keep something | Saves it unchanged as a [note](lesson-media.md#notes). Mây reads the notes in a later conversation. |

### Written guidance

Mây follows written guidance for slides, questions and flashcards. The guidance is a product judgment. Only a part of it rests on research.

## Changing the draft

- The author changes the draft by asking Mây.
- Mây reads the current draft before each change. It reports the change in one line.
- Mây writes with tools that act as the member. Onda checks each save like any other save.
- Each save names the version Mây read. A save with an old version fails, and Mây reads the draft again.
- The author can also edit the draft by hand and try it as a learner. [Drafts](lesson-publication.md#drafts) holds the rules.
- The form is read-only while Mây writes.
- Mây never shares, publishes, deletes or copies a lesson.

## The screen

- The screen shows the conversation and the draft. The draft includes the answer key, the flashcards and the notes.
- From 761 px the two sit side by side. On a phone the author switches between them.
- The draft reloads when a run ends.
