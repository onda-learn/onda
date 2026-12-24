---
title: Grant or revoke admin rights
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an operator grants or revokes a member's admin rights."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, change-member-access.md]
tags: [access, admin]
---

# Grant or revoke admin rights

## Purpose

Change a member’s [Onda admin rights](../features/account-access.md). The member keeps their access to learning.

Onda has no screen for this yet. Until it has one, the operator edits the member's row by hand in Supabase Studio.

## Prerequisites

The installation operator has access to Supabase Studio. The member has an active account.

## Flow

1. The operator finds the member in Supabase Studio.
2. The operator confirms the member's identity.
3. The operator grants or revokes Onda admin rights on that row. Use the same process to grant the first admin access during setup.
4. The member opens their profile in Onda. After revocation, test with a session that was already open.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Grant or revoke Onda admin rights
    Member->>Onda: Open profile
    Onda->>Server: Check current admin rights
    alt Admin rights granted
        Onda-->>Member: Show "Lessons to review"
    else Admin rights revoked
        Onda-->>Member: Show the profile without it
    end
```

## Result

- An admin sees "Lessons to review" on their profile. A member who is not an admin does not.
- After revocation, the next server check refuses an approval. This holds in an open session too.
- The member can still open permitted published lessons.

## Failures

- If the result differs, verify the account and its current rights in Studio.
- If the member also needs to lose access to learning, [suspend the account](change-member-access.md).
