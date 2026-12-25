---
title: Suspend or reactivate a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-25
description: "How an operator suspends or reactivates a member, and what the member then sees."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, ../operator-guide/manage-accounts.md]
tags: [access, suspension]
---

# Suspend or reactivate a member

## Purpose

Change whether an existing member can use Onda under the [account rules](../features/account-access.md).

Onda has no screen for this yet. The operator [makes the change by hand](../operator-guide/manage-accounts.md#suspend-or-reactivate-a-member).

## Prerequisites

The operator has checked which account needs the change.

## Flow

1. The operator finds the member and checks whether they are active or suspended.
2. The operator suspends the member to block access, or reactivates them to restore it.
3. The member opens a page or signs in again.
4. Onda refuses a suspended member and lets a reactivated one in.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Onda: Suspend or reactivate member
    Member->>Onda: Request a lesson from an existing session or sign in again
    alt Suspended
        Onda-->>Member: Deny access and sign the member out
    else Reactivated
        Onda-->>Member: Allow access after authentication
    end
```

## Result

- A suspended member loses access at the next page load, even in an existing session. Onda signs them out.
- A suspended member cannot sign in again.
- A reactivated member can sign in and open permitted lessons.

## Failures

If a suspended member still has access, the operator checks the change again and reports the problem.
