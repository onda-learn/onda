---
title: Meet Mây
type: workflow
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "How a new learner meets Mây on their first visit, and what Mây keeps from that talk."
audience: [learner]
shipped: true
related: [README.md, ../features/companion.md, ../features/account-access.md, invite-member.md, manage-may-memory.md]
tags: [companion, may, memory, first-visit]
---

# Meet Mây

**Built.**

## Purpose

Let a new learner and Mây get to know each other, under the [companion rules](../features/companion.md#the-first-meeting).

## Prerequisites

- The organization has configured an AI model.
- The learner has finished [their first sign-in](invite-member.md).
- The learner has not yet finished an activity.
- The learner has no conversation with Mây outside lessons.

## Flow

1. The learner reaches the home page for the first time.
2. Onda opens Mây's conversation over the home page. Mây greets the learner by nickname, or by display name. It asks what work they do.
3. The learner answers. Mây keeps the answer as a memory. It asks what they want to get better at.
4. The learner answers. Mây keeps that answer as a memory. It closes in one short line.
5. The learner returns to the home page with the return control.

At any step the learner can skip. The conversation closes and the home page shows. The learner can also ignore a question and ask Mây something else.

## Sequence

```mermaid
sequenceDiagram
    Learner->>Onda: Open the home page for the first time
    Onda-->>Learner: Mây's greeting and first question
    Learner->>Mây: Answer
    Mây->>Onda: Keep a memory
    Mây->>Learner: Ask what they want to get better at
    Learner->>Mây: Answer
    Mây->>Onda: Keep a memory
    Mây->>Learner: Close in one line
```

## Result

[What Mây remembers](manage-may-memory.md) lists the memories. In a later lesson, Mây's examples fit the learner's work. The conversation outside lessons holds the greeting and the answers.

## Failures

- If a reply fails, one notice offers to try again. The learner can also skip.
- If Mây cannot keep an answer, such as one about health or family, it says a kind word and goes on.
- If the learner skipped or the greeting failed, Onda does not open the meeting again. The learner can open Mây from the home page at any time and tell it about themselves.
- With no AI model configured, nothing happens. The home page opens as before.
- If a model is configured later, Mây does not meet a learner who has already finished an activity as new.
