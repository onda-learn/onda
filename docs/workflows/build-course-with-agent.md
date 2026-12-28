---
title: Build a course with an agent
type: workflow
status: draft
created: 2026-12-26
updated: 2026-12-28
description: "How a member has their own AI agent write lessons from existing material and build a course from them."
audience: [learner, admin]
shipped: true
related: [README.md, connect-agent.md, ../features/agent-access.md, ../features/lesson-publication.md, ../features/courses.md, share-lesson.md, review-shared-lesson.md]
tags: [agents, authoring, courses]
---

# Build a course with an agent

## Purpose

Turn existing material into lessons and a course through an [agent that acts as the member](../features/agent-access.md). The rules for [lessons](../features/lesson-publication.md) and [courses](../features/courses.md) apply unchanged.

## Prerequisites

- The member has [connected their agent](connect-agent.md).
- The member has the material: for each lesson a video link or file, and the questions with their answers and explanations.

## Flow

1. The member gives the agent the material and names the course.
2. The agent writes each lesson as a draft.
3. Onda tells the agent what each draft still lacks. The agent corrects the draft.
4. The member tries the drafts in Onda as a learner.
5. The member tells the agent to share the lessons. An admin's lessons are published. Another member's lessons wait for [review](review-shared-lesson.md). The agent can [update a lesson](update-lesson.md) later.
6. The agent creates the course, arranges the lectures and places the lessons.
7. The member tells the agent to publish the course. A new course is for invited members.
8. The member names the people who should learn it. The agent [finds each one](../features/courses.md#finding-members) and adds them.
9. To reach every member, the member tells the agent to ask for it. An admin then [decides](manage-course.md).

## Sequence

```mermaid
sequenceDiagram
    Member->>Agent: Give material, name the course
    loop Each lesson
        Agent->>Onda: Write the draft
        Onda-->>Agent: Say what the draft lacks
    end
    Member->>Onda: Try the drafts
    Member->>Agent: Order sharing
    Agent->>Onda: Share the lessons
    Agent->>Onda: Create and arrange the course
    Member->>Agent: Order publication
    Agent->>Onda: Publish the course
    Member->>Agent: Name the people
    Agent->>Onda: Add them to the course
    Agent->>Onda: Ask to open the course to everyone
```

## Result

The member opens the course in Onda and finds each published lesson in its place. A member of the course finds it too. A lesson that waits for review [takes its place](../features/courses.md#course-map) when an admin approves it.

## Failures

- **A draft breaks a publication rule.** Onda refuses to share it and names each unmet rule. The agent corrects the draft.
- **The member may not do a task.** Onda refuses it, as it does for the member on a screen.
- **A lesson waits for review.** The owner places it in the course once it is published, or at once when the owner wrote it.
- **A lesson [cannot be placed](../features/courses.md#lessons-in-a-course).** The agent leaves it out, or waits until it is published, and arranges the course again.
- **Two members share a name.** The agent shows [what Onda tells about each](../features/courses.md#finding-members) and asks which one is meant.
- **An admin declined to open the course.** The agent reads the admin's note. The member changes the course and asks again.
- **An admin disabled the course.** Its owner cannot publish it. An admin [enables it](../features/courses.md#disabling-a-course) first.
- **The installation is too old.** The tool names the release that the installation needs.
