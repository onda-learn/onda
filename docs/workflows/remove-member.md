---
title: Remove a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an operator removes a member who has left, and what stays of their records."
audience: [operator]
shipped: true
related: [README.md, ../features/account-access.md, change-member-access.md, ../adr/0017-soft-delete.md]
tags: [access, removal]
---

# Remove a member

## Purpose

Remove a member who has left the organization, under the [account rules](../features/account-access.md). Use [suspension](change-member-access.md) for a temporary block.

Onda has no screen for this yet. Until it has one, the operator edits the member's row by hand in Supabase Studio.

## Prerequisites

- The operator can open the Studio table editor.
- The operator has checked which account to remove.

## Flow

1. The operator opens the member's row in the Studio table editor.
2. The operator marks the row as deleted.
3. The operator tests a protected action in a session that was already open.
4. The operator tries a fresh sign-in.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Mark the member's row as deleted
    Member->>Onda: Request a lesson or sign in again
    Onda-->>Member: Deny access and sign the member out
```

## Result

The removed member loses access at the next page load, even in an existing session. Onda signs them out. They see the same screen as a suspended member. Onda keeps the member's row and learning records.

## Failures

- If a test still allows access, recheck the row in Studio.
- To undo a removal, clear the deleted mark on the same row.

Do not delete the account in the Studio Users screen. The database refuses that deletion while the member's row exists.
