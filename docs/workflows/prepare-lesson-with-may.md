---
title: Prepare a lesson with Mây
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-31
description: "How a member turns what they know into a draft lesson by talking with Mây."
audience: [learner]
shipped: true
related: [README.md, ../features/companion.md, ../features/lesson-activities.md, ../features/lesson-publication.md, ../features/daily-review.md, ../features/lesson-media.md, ../data-models/public/lessons.md]
tags: [companion, may, drafts, authoring]
---

# Prepare a lesson with Mây

**Built.**

## Purpose

Let a member turn what they know into a draft lesson, under the [lesson preparation rules](../features/lesson-preparation.md). Sharing and review come later, under [lesson publication](../features/lesson-publication.md).

## Prerequisites

- The member is signed in.
- The organization has configured an AI model for this work. With none, "Share what you know" does not show.

## Flow

### Make the first draft

1. The member selects "Share what you know" on the home page or in "My lessons". Onda creates a draft and opens it. A second selection makes a second draft.
2. Mây asks what the member wants to share.
3. The member answers. Mây asks what the lesson is for and who it is for, one or two questions at a time. It stops when it knows what a learner should remember.
4. Mây reads the draft, then saves the title, the goal, the slides and the quiz.

### Improve the draft

5. The member asks for a change, such as "make slide 2 shorter". Mây reads the draft again and changes only what was asked. It says what changed in one line.
6. The member selects "Edit" to change the draft by hand. They can change the title, the goal, the slides, the questions, how many of them the quiz asks, whether the slides or the quiz are optional, and the title and description of the slides and of the quiz. "Save" keeps the changes. The member cannot edit by hand while Mây writes.
7. The member selects "Try it as a learner" to follow the draft as a learner does. Onda saves nothing of it.
8. The member adds a picture to a slide. They choose a file, or ask Mây for one. Either way they write or change its description.
9. The member asks Mây for flashcards. Mây writes them from the slides.
10. The member pastes source text, or asks Mây to keep something. Mây saves it as a note and says who can read it. The draft panel shows the note.

### Finish the draft

11. The member reads what the lesson still lacks before it can be shared. The draft lists it.
12. The member returns later from "My lessons". The draft opens with its conversation. Mây reads the notes before it changes the draft.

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
    Onda-->>Member: Updated draft
    Member->>Mây: Ask for a change
    Mây->>Onda: Read the draft, save the change
    Mây->>Member: One line on what changed
    Member->>Onda: Edit by hand, save, try as a learner
    Onda-->>Member: Saved draft, and what it still lacks
```

## Result

- The draft holds a title, a goal, one Slides activity and one Quiz.
- Each question has one correct choice and an explanation for every choice.
- The draft can also hold [flashcards](../features/daily-review.md#flashcards) and [notes](../features/lesson-media.md#notes).
- The draft appears under "My lessons" as a draft. Nobody else can open it.

## Failures

| What happens | Result, and how to continue |
| --- | --- |
| A reply fails. | The member tries again. |
| The request is larger than one reply can carry out. | The reply fails. The member checks the draft and asks for the rest. [Changing the draft](../features/lesson-preparation.md#changing-the-draft) holds the rule. |
| The draft changed since Mây read it. | The save fails. Mây reads the draft again and repeats the change. |
| The draft changed since the member opened the form. | "Save" fails and Onda says so. The fields the member changed keep their text. The other fields take the new text. |
| A field is blank or past its limit. | Onda does not save. The member corrects the field. |
| The content breaks a rule, such as 11 slides. | The save fails and Mây fixes it. |
| The draft already holds 3 notes. | Mây says so and asks which note to replace. |
| The member asks Mây to share, publish, delete or copy the draft. | Mây never does. It says that sharing is the member's to do. |
