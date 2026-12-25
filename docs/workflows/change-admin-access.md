---
title: Grant or revoke admin rights
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-25
description: "How an operator grants or revokes a member's admin rights."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, change-member-access.md]
tags: [access, admin]
---

# Grant or revoke admin rights

## Purpose

Change a member’s [Onda admin rights](../features/account-access.md). The member keeps their access to learning.

Onda has no screen for this yet. The operator [makes the change by hand](../operator-guide/manage-accounts.md#grant-or-revoke-admin-rights).

## Prerequisites

The member has an active account.

## Flow

1. The operator finds the member.
2. The operator confirms the member's identity.
3. The operator grants or revokes Onda admin rights. Use the same process to grant the first admin access during setup.
4. The member opens their profile in Onda.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Onda: Grant or revoke Onda admin rights
    Member->>Onda: Open profile
    alt Admin rights granted
        Onda-->>Member: Show "Lessons to review"
    else Admin rights revoked
        Onda-->>Member: Show the profile without it
    end
```

## Result

- An admin sees "Lessons to review" on their profile. A member who is not an admin does not.
- After revocation, Onda refuses their next approval. This holds in an open session too.
- The member can still open permitted published lessons.

## Failures

- If the result differs, the operator checks the account and its rights again.
- If the member also needs to lose access to learning, [suspend the account](change-member-access.md).
