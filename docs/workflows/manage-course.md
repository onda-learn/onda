---
title: Manage a course
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-26
description: "How an operator changes a course by hand for its owner or an admin: its audience, its members, its cover, its quiz and its status."
audience: [operator]
shipped: true
related: [README.md, ../features/courses.md, ../operator-guide/manage-courses.md, take-lesson.md]
tags: [courses, access]
---

# Manage a course

## Purpose

Change a [course](../features/courses.md) at the request of its owner or an admin. Onda has no screen for these tasks yet. The operator [makes each change by hand](../operator-guide/manage-courses.md). An owner does each of their own tasks [through their own agent](build-course-with-agent.md) too: the cover, the quiz, the members, the request to open the course, and its publication.

## Prerequisites

- The course exists.
- The person who asks is the course's owner, or an admin for an admin task. [Who manages a course](../features/courses.md#who-manages-a-course) holds the rule.

## Flow

1. The owner or the admin asks the operator for one change from the table below.
2. The operator checks that this person may ask for it.
3. The operator makes the change.
4. The person who asked checks the course in Onda.

| Change | Who asks | What the person supplies | Rules |
| --- | --- | --- | --- |
| Open the course to everyone | The owner asks, and an admin approves | The course | [Opening a course to everyone](../features/courses.md#opening-a-course-to-everyone) |
| Add or remove a member | The owner | The member | [Course members](../features/courses.md#course-members) |
| Feature the course, or remove the mark | An admin | The course | [Featured courses](../features/courses.md#featured-courses) |
| Set or clear the cover | The owner | An illustration or an image | [How a course is built](../features/courses.md#how-a-course-is-built) |
| Turn the course quiz on or off | The owner | The choice | [Course quiz](../features/courses.md#course-quiz) |
| Unpublish or publish again | The owner | The choice | [Publication and removal](../features/courses.md#publication-and-removal) |
| Disable or enable | An admin | A note, to disable | [Disabling a course](../features/courses.md#disabling-a-course) |

## Sequence

```mermaid
sequenceDiagram
    Requester->>Operator: Ask for a change
    Operator->>Operator: Check that the requester may ask
    Operator->>Onda: Make the change
    Requester->>Onda: Open the course
    Onda-->>Requester: Show the changed course
```

## Result

After a change to who sees the course, sign in as a member who is not added to a course for invited members:

- The course is absent from Home and Explore.
- The course link shows that the course is not available.
- A link to one of its shared lessons does not open the lesson. Its published lessons open.

Sign in as an added member. The course is on Home with its cover.

## Failures

| What happens | How to continue |
| --- | --- |
| The person who asks is not the owner or an admin. | The operator refuses and names who can ask. |
| The owner wants to publish a disabled course. | An admin asks to enable it first. |
| The owner wants a published course to be a draft again. | The owner unpublishes it instead. |
| The member is already in the course. | Nothing changes. |
