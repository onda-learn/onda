---
title: Recover an account
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How a member who lost access gets a new password by email."
audience: [learner, operator]
shipped: true
related: [README.md, ../features/account-access.md, change-member-access.md]
tags: [access, recovery]
---

# Recover an account

**Built.**

## Purpose

Restore sign-in for an existing member. The account keeps its [permissions](../features/account-access.md).

Onda has no screen for this yet. Until it has one, the operator sends the recovery email from Supabase Studio.

## Prerequisites

- The installation signs in with passwords. An installation that [signs in with email codes](sign-in-with-code.md) needs no recovery.
- The member has an existing account and access to its mailbox.
- The operator has verified recovery email delivery and the return link.

## Flow

1. The member contacts the operator about a forgotten password.
2. The operator finds the existing account in Studio.
3. The operator requests a recovery email.
4. The member opens the link in Onda and sets a new password.
5. The member signs in and checks access to a previously available lesson.

## Sequence

```mermaid
sequenceDiagram
    Member->>Operator: Request recovery
    Operator->>Studio: Locate account and request recovery email
    Studio->>Member: Send recovery link
    Member->>Onda: Set new password and sign in
    Onda-->>Member: Show permitted lessons
```

## Result

The same account retains its previous permissions.

## Failures

- If the link fails, request a new email through the operator.
- If the account is suspended, the operator handles [reactivation](change-member-access.md) separately.
