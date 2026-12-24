---
title: Sign in with an email code
type: workflow
status: draft
created: 2026-12-22
updated: 2026-12-24
description: "How a member signs in with an 8-digit code from an email, on an installation that uses codes instead of passwords."
audience: [learner, operator]
shipped: true
related: [README.md, ../features/account-access.md, invite-member.md, change-member-access.md]
tags: [access, sign-in]
---

# Sign in with an email code

**Built.**

## Purpose

Let a member sign in without a password. [Account access](../features/account-access.md) owns the rules.

## Prerequisites

- The operator has set `ONDA_SIGN_IN=otp`.
- Email delivery works. The sign-in email template shows the code.
- The member has an account and can open its mailbox.

## Flow

1. The member opens Onda and enters their email.
2. Onda asks Supabase Auth to send a code to that address.
3. The member opens the email and enters the 8-digit code in Onda.
4. Onda checks the code and the member's access, then opens the home page.
5. On first sign-in, Onda asks for a display name before the home page. It also offers a nickname and an avatar.

## Sequence

```mermaid
sequenceDiagram
    Member->>Onda: Enter email
    Onda->>Auth: Request code
    Auth->>Member: Send email with code
    Member->>Onda: Enter code
    Onda->>Auth: Verify code
    Onda-->>Member: Show home page
```

## Result

The member sees their lessons. The session lasts as it does after a password sign-in.

## Failures

- **No email arrives.** The member checks the address and asks for a new code. Onda shows the same screen for an address with no account. If no email ever arrives, the member asks the operator.
- **The code is wrong, used or expired.** Onda shows one message. The member enters the code again or asks for a new one.
- **The account is suspended or removed.** Onda starts no session and shows that access was lost. The operator handles [reactivation](change-member-access.md).
- **Auth is unreachable.** Onda says the service is unavailable. The member tries again later.
