---
title: Sign up with a company email
type: workflow
status: draft
created: 2026-12-26
updated: 2026-12-26
description: "How a person with an email on one of the organization's domains creates their own Onda account, and what a person on another domain reads."
audience: [learner, operator]
shipped: true
related: [README.md, ../features/account-access.md, invite-member.md, sign-in-with-code.md]
tags: [access, sign-up]
---

# Sign up with a company email

**Built.**

## Purpose

Let a person with a company email create their own account. [Account access](../features/account-access.md#sign-up-by-company-email) owns the rules.

## Prerequisites

- The organization's list holds at least one email domain.
- The installation can send email.
- The person can open the mailbox of their company email.

## Flow

1. The person opens the sign-in page and chooses to sign up.
2. The person enters their company email.
3. Onda checks the domain of the email against the list.
4. Onda sends an email to the address.
5. The person proves the address:
   - On an installation that uses passwords, the person follows the link in the email and types a password twice.
   - On an installation that uses codes, the person enters the 8-digit code from the email.
6. Onda asks for a display name. It also offers a nickname and an avatar.
7. Onda opens the home page.

## Sequence

```mermaid
sequenceDiagram
    Person->>Onda: Enter company email
    Onda->>Person: Send email with link or code
    Person->>Onda: Follow link or enter code
    Person->>Onda: Enter display name
    Onda-->>Person: Show home page
```

## Result

The person is a member. They sign in the same way as an invited member.

## Failures

- **The domain is not on the list.** Onda creates no account and sends no email. The person reads [the refusal](../features/account-access.md#sign-up-by-company-email). The operator handles the [invitation](invite-member.md).
- **The email already has an account.** Onda shows the same screen as for a new email. The email holds a sign-in code, or a link that sets a new password.
- **No email arrives.** The person checks the address, waits a minute and signs up again.
- **The link is invalid, used or expired.** The person signs up again and follows the new link.
- **Sign-up is unavailable.** Onda says the service is unavailable. The person tries again later.
