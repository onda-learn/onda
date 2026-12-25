---
title: "ADR-0047: Open sign-up as a self-service invitation"
type: adr
id: ADR-0047
template: decision-record
version: 1.0.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-26
updated: 2026-12-26
related: [README.md, ../data-models/public/signup-requests.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0011-database-clients.md, 0030-settings-in-environment.md, ../features/account-access.md, ../data-models/public/signup-domains.md]
tags: [access, sign-up, invitations]
---

# ADR-0047: Open sign-up as a self-service invitation

## Status

**Proposed** on 2026-12-26. The maintainer approved the behavior. This record proposes the mechanism.

## Context

A person with a company email creates their own account. [Account access](../features/account-access.md#sign-up-by-company-email) holds the rules.

- Supabase Auth opens sign-up to every email or to none. It has no list of domains.
- Onda already invites a member by email, and the invitation flow ends in a working account.
- The operator edits data in Supabase Studio. Onda has no settings screen.

## Decision drivers

1. A request that skips Onda must create no account.
2. A missing or wrong setting must close sign-up, not open it.
3. The operator changes the list without a restart.
4. A new account must reuse the first-run steps that exist.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Self-service invitation** | Public sign-up stays off. Reuses the invitation link and the sign-in code. An empty list closes sign-up. | One server function runs with the service role for a visitor with no session. |
| Public sign-up with an Auth hook that checks the domain | Supabase Auth creates the account itself | Each installation must register the hook. Without it, sign-up is open to everyone. An invitation passes through the same hook. |
| Public sign-up with a check in Onda only | Least code | A direct call to Supabase Auth skips the check. |
| The list in an environment variable | Follows [ADR-0030](0030-settings-in-environment.md) | A change needs a restart. The maintainer chose Studio. |

## Decision

We will treat sign-up as an invitation that the person sends to themself.

1. Public sign-up stays off in Supabase Auth, on every installation.
2. The table [`signup_domains`](../data-models/public/signup-domains.md) holds the list. The operator edits it by hand.
3. One privileged server function takes an email address and nothing else. It needs no session. A second one tells a page whether the list holds a row.
4. The function compares the text after the last `@`, in lower case, with the list.
5. On a password installation, the function sends a Supabase invitation. The link opens the first-run step of an invited member.
6. On a code installation, the function creates the account. The existing sign-in code then proves the address.
7. The invitation carries a mark for a self sign-up, so one email template words both cases.
8. An invitation from the operator does not pass through the function.
9. One database function checks the limits and records the request under a lock, so parallel requests cannot pass together. The table [`signup_requests`](../data-models/public/signup-requests.md) holds the time of each address's last request. A send that fails releases the record. [Account access](../features/account-access.md#sign-up-by-company-email) states the limits.
10. For an address that has an account on a password installation, the function sends the recovery email. An opened link then never leaves a person without a way in.
11. A refusal by the Auth email limit reads as accepted, so the answer never depends on whether the account exists.

Rule 3 is an exception to [ADR-0011](0011-database-clients.md): no member row exists to read first. [Account access](../features/account-access.md#sign-up-by-company-email) holds what the person reads in each case.

## Consequences

### Easier

- A fresh installation has an empty list, so sign-up is closed until the operator adds a domain.
- The sign-up path adds no first-run screen and no email template.

### Harder

- Sign-ups share the installation's email limit with invitation and recovery emails. The limits of rule 9 bound that share.
- A visitor can fill the hourly limit with made-up addresses on a listed domain and close sign-up for that hour. Onda has no limit by network address and no captcha.
- A visitor can learn which domains are listed by trying addresses. The maintainer accepted this for a clear refusal message.
- On a code installation the account exists before the person proves the address. It opens nothing until a code is entered.

## Confirmation

- An integration test signs up through Supabase Auth directly and gets a refusal.
- An integration test reads `signup_domains` as a member and as a visitor and gets no row.
- An integration test signs up an unlisted address and finds no new account.
- An integration test signs up a listed address twice and gets the same answer both times.
- An integration test signs up an address whose link was used and finds a recovery email.
- An integration test signs up one address ten times in parallel and finds one email.
- A browser test signs up, follows the email and reaches the home page.

## Links

- [ADR-0010: member rights](0010-member-rights.md)
- [ADR-0011: database clients](0011-database-clients.md)
- [ADR-0030: settings in the environment](0030-settings-in-environment.md)
