---
title: Prepare a lesson with Mây
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How a member turns what they know into a draft lesson by talking with Mây, and what the draft screen shows."
audience: [learner]
shipped: true
related: [README.md, ../features/companion.md, ../features/lesson-activities.md, ../features/lesson-publication.md, ../features/daily-review.md, ../features/lesson-media.md, ../data-models/public/lessons.md]
tags: [companion, may, drafts, authoring]
---

# Prepare a lesson with Mây

**Built.**

## Purpose

Let a member turn what they know into a draft lesson, under the [companion rules](../features/companion.md#preparing-a-lesson). Sharing and review come later, under [lesson publication](../features/lesson-publication.md).

## Prerequisites

The member is signed in. The organization has configured an AI model for this work. With none, "Share what you know" does not show.

## Flow

1. The member selects "Share what you know" on the home page or in "My lessons". Onda creates a draft and opens its screen. A second selection makes a second draft.
2. The screen shows the conversation and the draft. Mây's first line asks what the member wants to share.
3. The member answers. Mây asks what the lesson is for and who it is for, one or two questions at a time, until it knows what a learner should remember.
4. Mây reads the draft, then saves the title, the goal, the slides and the quiz. The draft panel reloads when the run ends.
5. The member asks for a change, such as "make slide 2 shorter". Mây reads the draft again, changes only what was asked, and says what changed in one line.
6. The member changes the draft by hand: "Edit" opens a form for the title, the goal, the slides and the questions. "Save" keeps the changes. The form is read-only while Mây writes.
7. The member selects "Try it as a learner" to follow the draft as a learner does. Nothing of it is saved.
8. The member adds a picture to a slide: they choose a file, or ask Mây for one. Either way they write or change its description.
9. The member asks Mây for flashcards. Mây writes them from the slides, and the draft panel lists them.
10. The member pastes source text, or asks Mây to keep something. Mây saves it as a note and says who can read it. The draft panel shows the note.
11. The draft screen lists what the lesson still lacks before it can be shared.
12. The member returns later from "My lessons". The draft opens with its conversation. Mây reads the notes before it changes the draft.

On a phone, one panel shows at a time. A switch moves between "Chat" and "Draft".

## Sequence

```mermaid
sequenceDiagram
    Member->>Onda: Share what you know
    Onda-->>Member: New draft and its conversation
    Member->>Mây: What they know
    Mây->>Member: Questions about the audience and the goal
    Member->>Mây: Answers
    Mây->>Onda: Read the draft
    Mây->>Onda: Save title, goal, slides and quiz
    Onda-->>Member: Draft panel reloads
    Member->>Mây: Ask for a change
    Mây->>Onda: Read the draft, save the change
    Mây->>Member: One line on what changed
    Member->>Onda: Edit by hand, save, try as a learner
    Onda-->>Member: Saved draft, and what it still lacks
```

## Result

The draft holds a title, a goal, one Slides activity and one Quiz. Each question has one correct choice and an explanation for every choice. It can also hold [flashcards](../features/daily-review.md#flashcards) and [notes](../features/lesson-media.md#notes). The draft appears under "My lessons" as a draft. Nobody else can open it.

## Failures

- If a reply fails, one notice offers to try again.
- If the draft changed since Mây read it, the save fails. Mây reads the draft again and repeats the change.
- If the draft changed since the member opened the form, "Save" fails. The form says so and reloads the draft. The fields the member changed keep their text.
- If a field is blank or past its limit, the form marks it and does not save.
- If the content breaks a rule, such as 11 slides, the save fails and Mây fixes it.
- If the draft already holds 3 notes, Mây says so and asks which note to replace.
- Mây never shares, publishes, deletes or copies the draft. When asked, it says that sharing is the member's to do.
