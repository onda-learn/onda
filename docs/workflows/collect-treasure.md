---
title: Collect a course treasure
type: workflow
status: draft
created: 2026-12-25
updated: 2026-12-25
description: "How to open a course chest and find an earlier discovery."
audience: [learner]
shipped: true
related: [README.md, take-lesson.md, ../features/courses.md, ../features/my-ocean.md]
tags: [courses, rewards]
---

# Collect a course treasure

## Purpose

Open a chest and find its [treasure](../features/my-ocean.md#course-treasures) in My Ocean.

## Prerequisites

Sign in and finish a [course](../features/courses.md#course-map).

## Flow

1. The learner finishes the course. The [lesson summary](../features/learning-progress.md#the-lesson-summary) leads to the chest, or to the course quiz when the course has one. The end of the quiz leads to the chest.
2. The learner taps "Open chest". A learner who left earlier finds the chest on the home page, the course map or in My Ocean.
3. The chest opens at once. Onda reveals the item, celebrates and saves the discovery. The item now lies on the reef floor.
4. The learner returns to My Ocean. If one lesson finished several courses, open each remaining chest there or on its course map.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Finish the last stop
    Onda->>Onda: Reserve a treasure
    Onda-->>Learner: Offer the course quiz, then the chest
    Learner->>Onda: Open the chest now or later
    Onda-->>Learner: Reveal the reserved item
```

## Result

Sign in again and open My Ocean. Select the item in the list. Check that its name and date match.

## Failures

If the chest or collection fails to load, try again. The course stays complete. If the course disappears, use My Ocean to open the chest.
