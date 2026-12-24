---
title: Grant or revoke admin rights
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an operator grants or revokes a member's admin rights."
audience: [operator]
shipped: false
related: [README.md, ../features/account-access.md, change-member-access.md]
tags: [access, admin]
---

# Grant or revoke admin rights

## Purpose

Change a member’s [Onda admin rights](../features/account-access.md). The member keeps their access to learning.

## Prerequisites

The installation operator has access to Supabase Studio. The member has an active account.

## Flow

1. The operator finds the member in Supabase Studio.
2. The operator confirms the member's identity.
3. The operator manually grants or revokes Onda admin rights. Use the same process to grant the first admin access during setup.
4. The member tries to create a draft in Onda. After revocation, test with a session that was already open.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Grant or revoke Onda admin rights
    Member->>Onda: Create a draft
    Onda->>Server: Check current admin rights
    alt Admin rights granted
        Server-->>Onda: Allow creation
        Onda-->>Member: Show draft
    else Admin rights revoked
        Server-->>Onda: Deny creation
        Onda-->>Member: Show access denied
    end
```

## Result

An admin can create a draft without Studio access. After revocation, the next server check blocks draft creation. The member can still open permitted published lessons.

## Failures

- If the result differs, verify the account and its current rights in Studio.
- If the member also needs to lose access to learning, [suspend the account](change-member-access.md).
