---
title: Suspend or reactivate a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-21
related: [README.md, ../features/account-access.md]
tags: [access, suspension]
---

# Suspend or reactivate a member

## Purpose

Change whether an existing member can use Onda under the [account rules](../features/account-access.md).

## Prerequisites

The operator can look up the member in the deployed Studio and has checked which account needs the change.

## Flow

1. The operator opens the account in Studio and checks its current state.
2. The operator selects suspension to block access or reactivation to restore it.
3. The operator checks the resulting state. Verify the change with a fresh sign-in during the pilot.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Find member and change account state
    Studio-->>Operator: Show resulting state
    Member->>Onda: Try a fresh sign-in
    alt Suspended
        Onda-->>Member: Deny access
    else Reactivated
        Onda-->>Member: Allow access after authentication
    end
```

## Result

A suspended account cannot start a new learning session. A reactivated member can sign in and open permitted lessons.

## Failures

If a fresh sign-in gives unexpected access, recheck the account and state in Studio. Test existing sessions separately. The revocation deadline for those sessions remains open.
