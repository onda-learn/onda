---
title: Share a lesson
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-28
description: "How a member shares a draft by link, and how the author copies or removes the shared lesson."
audience: [learner, admin]
shipped: true
related: [README.md, ../features/lesson-publication.md, prepare-lesson-with-may.md, review-shared-lesson.md, take-lesson.md]
tags: [sharing, publication, link]
---

# Share a lesson

## Purpose

Let a member pass a [lesson they wrote](../features/lesson-publication.md#sharing-a-lesson) to others before an admin reviews it.

## Prerequisites

Sign in as an active member who has a [draft](prepare-lesson-with-may.md) that meets the publication rules.

## Flow

1. The author opens their profile and finds the draft under "My lessons".
2. The author selects Share. Onda says that only [how many questions the quiz asks](../features/lesson-activities.md#changing-the-number-after-sharing) can change after sharing.
3. The author confirms. Onda checks the publication rules.
   - A rule is unmet: Onda lists each unmet rule and keeps the draft. The author corrects it and tries again.
   - Every rule is met: the lesson now waits for review.
4. The author selects Copy link or Send link.
5. Another member opens the link. Onda adds them to the lesson's readers, and they learn the lesson. It shows "Not reviewed yet" with the author's name and picture.
6. To change the lesson, except for how many questions its quiz asks, the author selects "Copy to a new draft". They correct the copy and share it. The copy has a new link.
7. To withdraw the lesson, the author selects Remove and confirms.

## Sequence

```mermaid
sequenceDiagram
    Author->>Onda: Share draft
    Onda->>Onda: Check publication rules
    alt Rules unmet
        Onda-->>Author: List each unmet rule
    else Rules met
        Onda-->>Author: Lesson waits for review, link ready
        Member->>Onda: Open the link
        Onda->>Onda: Add the member to the readers
        Onda-->>Member: Lesson with "Not reviewed yet" and the author
    end
```

## Result

- The lesson shows "Waiting for review" in My lessons.
- The member who opened the link sees their progress saved. They see the lesson in no list.
- When the author is an admin, Onda publishes the lesson at once. "Not reviewed yet" never shows.

## Failures

- If the draft changed in another window, Onda refuses the share. Open My lessons again and retry.
- If the author removes the lesson, its link no longer opens it. Members keep their records.
- If a member is suspended, they can open no link.
- A member who never opened the link cannot read the lesson, even with its id from elsewhere in Onda.
