---
title: See or remove what Mây remembers
type: workflow
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "How a learner reads what Mây remembers about them and removes any part of it."
audience: [learner]
shipped: true
related: [README.md, ../features/companion-memory.md, ../features/companion.md, meet-may.md]
tags: [companion, may, memory, privacy]
---

# See or remove what Mây remembers

## Purpose

Let a learner check and remove what Mây keeps about them, under the [memory rules](../features/companion-memory.md).

## Prerequisites

The learner is signed in. The organization has configured an AI model.

## Flow

1. The learner opens their profile and finds "What Mây remembers".
2. Onda lists the memories, the newest first, and the journal by day.
3. The learner removes one item. They can also remove everything, after a confirmation.
4. Onda removes the item from the list at once. With nothing left, one line replaces the list. It says that Mây remembers nothing.

The learner can also ask Mây in a conversation to forget something. Mây removes the matching memory.

## Result

The item is gone from the list. Mây no longer uses it in any conversation.

## Failures

- If a removal fails, the item stays on the list with one short notice. The learner tries again.
- Mây can learn the same thing again when the learner says it again.
