---
title: Suspend or reactivate a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an operator suspends or reactivates a member, and what the member then sees."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, ../adr/0010-member-rights.md]
tags: [access, suspension]
---

# Suspend or reactivate a member

## Purpose

Change whether an existing member can use Onda under the [account rules](../features/account-access.md).

Onda has no screen for this yet. Until it has one, the operator edits the member's row by hand in Supabase Studio.

## Prerequisites

- The operator can look up the member in the deployed Studio.
- The operator has checked which account needs the change.

## Flow

1. The operator opens the member's row in the Studio table editor.
2. The operator checks the current status.
3. The operator sets the new status. Use suspended to block access. Use active to restore it.
4. The operator checks the resulting state.
5. During the pilot, the operator tests a protected action in an existing session. They also try a fresh sign-in.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Find member and change account state
    Studio-->>Operator: Show resulting state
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

The [member rights decision](../adr/0010-member-rights.md) explains why Onda keeps this status itself.

## Failures

If either test still allows access after suspension, recheck the account and state in Studio. Report any protected request that still succeeds.
