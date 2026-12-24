---
title: Invite a member
type: workflow
status: draft
created: 2026-12-21
updated: 2026-12-24
description: "How an operator invites a person, and how that person joins and sets a password."
audience: [learner, operator]
shipped: true
related: [README.md, ../features/account-access.md, recover-account.md]
tags: [access, invitation]
---

# Invite a member

**Built.**

## Purpose

Give a colleague [member access](../features/account-access.md) to the installation.

Onda has no screen for this yet. Until it has one, the operator sends the invitation from Supabase Studio.

## Prerequisites

- The operator has checked invitation support in the deployed Studio.
- Email delivery and redirects back to Onda are configured.

## Flow

1. The operator looks up the address in Studio.
2. The operator sends an invitation to the new member.
3. The member opens the invitation email and follows the link to Onda.
4. The member sets a password and enters a display name. A nickname and an avatar are optional. On an installation that [signs in with email codes](sign-in-with-code.md), there is no password.
5. The member reaches the home page. When the organization has configured an AI model, [Mây greets them](meet-may.md) and asks two short questions. The member can skip.
6. The member opens a permitted published lesson.

## Sequence

```mermaid
sequenceDiagram
    Operator->>Studio: Invite member
    Studio->>Member: Send invitation email
    Member->>Onda: Follow link and set password
    Member->>Onda: Sign in
    Onda-->>Member: Home page, with Mây's greeting when a model is configured
    Onda-->>Member: Show permitted lessons
```

## Result

The member can learn without Studio access. Check that their profile shows no "Lessons to review". Only an admin sees that section.

## Failures

- If the email never arrives, the operator checks the address and mail delivery.
- If the link is invalid, Onda directs the member to the operator for a fresh email.
- For an existing account with a forgotten password, use [recovery](recover-account.md).
