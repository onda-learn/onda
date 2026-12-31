---
title: Manage a course
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-31
description: "How the owner of a course or an admin changes it through their own agent: its content, its audience, its members, its cover, its quiz and its status."
audience: [learner, admin]
shipped: true
related: [README.md, ../features/courses.md, connect-agent.md, take-lesson.md]
tags: [courses, access]
---

# Manage a course

## Purpose

Change a [course](../features/courses.md) that exists already. The owner or an admin does it through [their own agent](../features/agent-access.md). Onda has no screen for these tasks yet.

## Prerequisites

- The course exists.
- The owner or the admin has [connected their agent](connect-agent.md).

## Flow

1. The owner or the admin tells their agent which change they want.
2. The agent names the course and what the change does. It asks first when [the change needs a yes](../features/agent-access.md#what-an-agent-can-do).
3. Onda checks that this person may make the change, and makes it.
4. The agent shows the course as it is now.

| Change | Who | What the person supplies | Rules |
| --- | --- | --- | --- |
| Add or remove a member | The owner or an admin | The member's name or email | [Finding members](../features/courses.md#finding-members) |
| Ask to open the course to everyone | The owner or an admin | The course | [Opening a course to everyone](../features/courses.md#opening-a-course-to-everyone) |
| Approve or decline that request | An admin | A note, to decline | [Opening a course to everyone](../features/courses.md#opening-a-course-to-everyone) |
| Feature the course, or remove the mark | An admin | The course | [Featured courses](../features/courses.md#featured-courses) |
| Change the title, the description, the theme, the lectures or the lessons | The owner or an admin | The change | [How a course is built](../features/courses.md#how-a-course-is-built) |
| Set or clear the cover | The owner or an admin | An illustration or an image | [How a course is built](../features/courses.md#how-a-course-is-built) |
| Turn the course quiz on or off | The owner or an admin | The choice | [Course quiz](../features/courses.md#course-quiz) |
| Unpublish or publish again | The owner or an admin | The choice | [Publication and removal](../features/courses.md#publication-and-removal) |
| Delete the course | The owner or an admin | The course | [Publication and removal](../features/courses.md#publication-and-removal) |
| Disable or enable | An admin | A note, to disable | [Disabling a course](../features/courses.md#disabling-a-course) |

## Sequence

```mermaid
sequenceDiagram
    Owner->>Agent of the owner: Ask to open the course
    Agent of the owner->>Onda: Send the request
    Admin->>Agent of the admin: Show what waits
    Onda-->>Agent of the admin: List the requests
    Admin->>Agent of the admin: Approve, or decline with a note
    Agent of the admin->>Onda: Store the decision
    Onda-->>Agent of the owner: Show the decision with the course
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
| The person is not the owner or an admin. | Onda refuses. The person asks someone who can. |
| An admin wants to open a course that nobody asked to open. | The admin asks first, then approves. |
| An admin declines the request. | The owner reads the note, changes the course and asks again. |
| The owner wants to publish a disabled course. | An admin enables it first. |
| The owner of a course has left Onda. | An admin manages the course. |
| Someone wants a published course to be a draft again. | They unpublish it instead. |
| The member is already in the course. | Nothing changes. |
