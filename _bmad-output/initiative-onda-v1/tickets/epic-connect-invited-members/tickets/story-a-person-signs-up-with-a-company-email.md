---
id: 10
type: story
title: "A person signs up with a company email"
parent: epic-connect-invited-members
covers: [E08-REQ-27, E08-REQ-28, E08-REQ-29, E08-REQ-30, E08-REQ-31, E08-REQ-32, E08-REQ-33, E08-REQ-34, E08-REQ-35, E08-REQ-36, E08-REQ-40, E08-REQ-41, E08-REQ-42, E08-REQ-43]
okrs: [OKR-5]
invariants: []
context:
  - docs/features/account-access.md
  - docs/adr/0047-sign-up-as-self-service-invitation.md
  - docs/development-guide/implementation-rules.md
after: [6, 9]
refined: true
hitl: false
risk: high
---

# A person signs up with a company email

## Description

A person whose email domain is on the organization's list creates their own account, without the operator. An email link or a code proves the address. Any other address reads a clear refusal.

## Requirements

- **E08-REQ-27 — Sign-up by domain:** WHEN a person submits an email on a listed domain, Onda shall create an account for that email.
- **E08-REQ-28 — Refused domain:** IF the email's domain is not on the list, THEN Onda shall create no account.
- **E08-REQ-29 — Refusal message:** IF the email's domain is not on the list, THEN Onda shall tell the person to ask for an invitation.
- **E08-REQ-30 — Proof by link:** WHERE the installation signs in with passwords, Onda shall send the new account an email link that opens the first password step.
- **E08-REQ-31 — Proof by code:** WHERE the installation signs in with codes, Onda shall send the new account an 8-digit code.
- **E08-REQ-32 — Same answer:** IF the submitted email already has an account, THEN Onda shall answer as it answers for a new account.
- **E08-REQ-33 — Direct sign-up closed:** IF a request asks Supabase Auth to create an account without Onda's check, THEN Supabase Auth shall reject the request.
- **E08-REQ-34 — Private list:** Onda shall refuse a read of the domain list by any member or visitor.
- **E08-REQ-35 — Invitation ignores the list:** WHEN the operator invites an email on an unlisted domain, Onda shall accept the invitation link.
- **E08-REQ-36 — Domain removal:** WHEN the operator removes a domain from the list, Onda shall keep the access of existing accounts on that domain.
- **E08-REQ-40 — Password typed twice:** IF the two password entries differ, THEN Onda shall keep the current password.
- **E08-REQ-41 — Way in for an existing account:** WHEN a person signs up with an email that has an account, Onda shall send that email its usual way in.
- **E08-REQ-42 — Address interval:** IF an address signs up twice within 60 seconds, THEN Onda shall send one email.
- **E08-REQ-43 — Installation limit:** IF 120 addresses signed up within the last hour, THEN Onda shall answer that sign-up is unavailable.

## Invariants & Boundaries

- Must not change: sign-in, invitation and recovery for existing members.
- Must not change: public sign-up stays off in Supabase Auth.
- Out: an Onda screen for the domain list, and closing an account from Onda.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-27, E08-REQ-30 | Listed address, password installation | One invitation email; its link opens the first password step; then the home page | Integration test, browser test |
| E08-REQ-27, E08-REQ-31 | Listed address, code installation | One email with an 8-digit code; the code opens the name step | Integration test |
| E08-REQ-28, E08-REQ-29 | Unlisted address | The refusal message; no account, no email | Integration test, browser test |
| E08-REQ-28 | Empty list | Every address is refused | Integration test |
| E08-REQ-27 | Listed domain typed in upper case | The account is created | Unit test |
| E08-REQ-28 | Subdomain of a listed domain | Refused | Unit test |
| E08-REQ-32 | Listed address that has an account | The same answer as a new address | Integration test |
| E08-REQ-40 | Two different password entries | A field error; no password is set | Unit test |
| E08-REQ-41 | Listed address whose link was used | A recovery email; its link opens the password step | Integration test |
| E08-REQ-42 | One address twice in a minute | One email | Integration test |
| E08-REQ-43 | 120 addresses in the last hour | Sign-up is unavailable | Unit test |
| E08-REQ-33 | Direct sign-up call to Supabase Auth | Rejected | Integration test |
| E08-REQ-34 | A member and a visitor read the list | No row | Integration test |
| E08-REQ-35 | Operator invites an unlisted address | The link opens the first-run step | Integration test |
| E08-REQ-36 | A domain is removed after a member joined | The member still signs in | Integration test |

Verify: on the local stack, add a domain in Studio, sign up with an address on it, follow the email in the mail catcher and reach the home page. Then sign up with another domain and read the refusal.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- adr — docs/adr/0047-sign-up-as-self-service-invitation.md
- feature — docs/features/account-access.md, section Sign-up by company email
- convention — docs/development-guide/implementation-rules.md
- design — the `/studio` mock of the sign-up screen, built before the production screen

## Notes

- Decision (2026-12-26): One check beyond the criteria, because the risk is high: a direct sign-up call to Supabase Auth is tested against the running stack, not mocked.
- Decision (2026-12-26): A second sign-up while the link is unused sends a fresh link. The integration test showed it.
