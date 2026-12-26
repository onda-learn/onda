---
title: Build a course with an agent
type: workflow
status: draft
created: 2026-12-26
updated: 2026-12-26
description: "How a member has their own AI agent write lessons from existing material and build a course from them."
audience: [learner, admin]
shipped: false
related: [README.md, ../features/agent-access.md, ../features/lesson-publication.md, ../features/courses.md, share-lesson.md, review-shared-lesson.md]
tags: [agents, authoring, courses]
---

# Build a course with an agent

## Purpose

Turn existing material into lessons and a course through an [agent that acts as the member](../features/agent-access.md). The rules for [lessons](../features/lesson-publication.md) and [courses](../features/courses.md) apply unchanged.

## Planned: prerequisites

- The member is active and runs an AI agent with the command-line tool.
- The member has the material: for each lesson a video link or file, and the questions with their answers and explanations.

## Planned: flow

1. The member signs in from the tool to their installation.
2. The member gives the agent the material and names the course.
3. The agent writes each lesson as a draft.
4. Onda tells the agent what each draft still lacks. The agent corrects the draft.
5. The member tries the drafts in Onda as a learner.
6. The member tells the agent to share the lessons. An admin's lessons are published. Another member's lessons wait for [review](review-shared-lesson.md).
7. The agent creates the course, arranges the lectures and places the lessons.
8. The member tells the agent to publish the course. A new course is for invited members.
9. To reach every member, the owner asks to [open the course to everyone](../features/courses.md#opening-a-course-to-everyone), and an admin approves.

## Planned: sequence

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
    Agent->>Onda: Ask to open the course to everyone
```

## Planned: result

The member opens the course in Onda and finds each lesson in its place. A member of the course finds it too, and so does every member once an admin has opened it.

## Planned: failures

- **A draft breaks a publication rule.** Onda refuses to share it and names each unmet rule. The agent corrects the draft.
- **The member may not do a task.** Onda refuses it, as it does for the member on a screen.
- **A lesson waits for review.** The owner places it in the course once it is published, or at once when the owner wrote it.
- **The installation is too old.** The tool names the release that the installation needs.
