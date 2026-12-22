---
title: Meet Mây
type: workflow
status: draft
created: 2026-12-22
updated: 2026-12-22
description: "How a new learner meets Mây on their first visit, and what Mây keeps from that talk."
audience: [learner]
shipped: false
related: [README.md, ../features/companion.md, ../features/account-access.md, invite-member.md, manage-may-memory.md]
tags: [companion, may, memory, first-visit]
---

# Meet Mây

## Purpose

Let a new learner and Mây get to know each other, under the [companion rules](../features/companion.md).

## Prerequisites

The learner has finished [their first sign-in](invite-member.md). The organization has configured an AI model.

## Flow

1. The learner reaches the home page for the first time.
2. Onda opens Mây's conversation. Mây greets the learner by nickname, or by display name.
3. Mây asks what work the learner does. The learner answers.
4. Mây asks what the learner wants to get better at. The learner answers.
5. Mây keeps each answer as a memory and returns the learner to the home page.

At any step the learner can skip. Onda then shows the home page.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Open the home page for the first time
    Onda-->>Learner: Mây's greeting
    Mây->>Learner: Ask about their work
    Learner->>Mây: Answer
    Mây->>Onda: Keep a memory
    Mây->>Learner: Ask what they want to get better at
    Learner->>Mây: Answer
    Mây->>Onda: Keep a memory
```

## Result

[What Mây remembers](manage-may-memory.md) lists the memories. In a later lesson, Mây's examples fit the learner's work.

## Failures

- If a reply fails, one notice offers to try again. The learner can also skip.
- A learner who skipped opens Mây from the home page and tells it about themselves at any time. Onda does not open the meeting again.
