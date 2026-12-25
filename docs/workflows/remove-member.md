---
title: Remove a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-25
description: "How an operator removes a member who has left, and what stays of their records."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, change-member-access.md, ../operator-guide/manage-accounts.md]
tags: [access, removal]
---

# Remove a member

## Purpose

Remove a member who has left the organization, under the [account rules](../features/account-access.md). Use [suspension](change-member-access.md) for a temporary block.

Onda has no screen for this yet. The operator [removes the member by hand](../operator-guide/manage-accounts.md#remove-a-member).

## Prerequisites

The operator has checked which account to remove.

## Flow

1. The operator finds the member and removes them.
2. The member opens a page or signs in again.
3. Onda refuses access and signs the member out.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Onda: Remove member
    Member->>Onda: Request a lesson or sign in again
    Onda-->>Member: Deny access and sign the member out
```

## Result

The removed member loses access at the next page load, even in an existing session. Onda signs them out. They see the same screen as a suspended member. Onda keeps the member's account and learning records.

## Failures

- If a removed member still has access, the operator checks the removal again and reports the problem.
- The operator can undo a removal. The member then has the access they had before.
