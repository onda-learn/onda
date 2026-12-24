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
- Each draft has its own conversation with Mây, which opens with one fixed line.
- The conversation is private to the author. The [sensitive topics](companion.md#sensitive-topics) and the fixed replies apply as in every conversation.
- With no AI model configured for this work, "Share what you know" does not show.

## What Mây asks and writes

- Mây asks what the member knows, who it is for and what a learner should remember, one or two questions at a time. It drafts only when it knows all three.
- Mây then writes the title, the goal, the [slides](lesson-activities.md#slides) and a quiz: 5 to 8 slides and 2 to 3 questions at first. Each question has 2 to 4 choices, the correct one and an explanation for every choice.
- The lesson says what the author told Mây. Mây adds no fact the author did not give, and asks when something is missing.
- When the author asks, Mây makes one [image](lesson-media.md#slide-images) for one slide. With no image model, Mây says the author can upload one.
- When the author asks, Mây writes the lesson's [flashcards](daily-review.md#flashcards). After the first draft, Mây says once that it can.
- When the author pastes source text or asks Mây to keep something, Mây saves it unchanged as a [note](lesson-media.md#notes). Mây reads the notes in a later conversation.
- Mây follows written guidance for slides, questions and flashcards. The guidance is a product judgment. Only a part of it rests on research.

## Changing the draft

- The author changes the draft by asking Mây. Mây reads the draft as it is now before each change, and reports the change in one line.
- Mây writes with tools that act as the member. Each save is checked like any save and names the version Mây read. An old version fails, and Mây reads again.
- The author also edits the draft by hand and tries it as a learner ([rules](lesson-publication.md#drafts)). The form is read-only while Mây writes.
- Mây never shares, publishes, deletes or copies a lesson.

## The screen

- The screen shows the conversation and the draft, with the answer key, the flashcards and the notes.
- From 761 px they sit side by side. On a phone the author switches between them.
- The draft reloads when a run ends.
