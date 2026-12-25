---
type: epic
title: Connect invited members
parent: initiative-onda-v1
covers: [CAP-9, E08]
okrs: [OKR-5]
invariants: [INV-1, INV-6]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
refined: true
risk: high
---

# Connect invited members

## Description

A member signs in on a phone, sets their own password and display name, and picks a language. Rights come from Postgres on every check, so suspension, removal and revoked admin rights take effect at once. As the opening epic, it also delivers the project, the dev-only mock studio, the schema with every access rule, CI and one spike on the unverified hosting and playback points. Email invitation and recovery follow after the MVP boundary.

## Outcome

A member signs in and keeps their rights, while the operator manages every account from Studio (OKR-5).

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-5 | Account access | None | Open (OQ-1) | Open | Open | Manual invitation, sign-in and recovery test with a learner outside the project team | 5, 6, 10 |

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.

## Requirements

- **E08-REQ-01 — Local run:** The repository shall start Onda and the local Supabase stack with commands recorded in `AGENTS.md` and `CONTRIBUTING.md`.
- **E08-REQ-02 — CI bands:** WHEN a pull request changes code, CI shall run lint, typecheck, unit, integration and browser bands (ADR-0018).
- **E08-REQ-03 — Interface language:** Onda shall take every interface string from the `vi` and `en` message files, with no locale in the URL (ADR-0005).
- **E08-REQ-04 — Mock studio:** The dev-only `/studio` route shall render one whole-screen mock per learner screen and state, selected by `?state=`.
- **E08-REQ-05 — Studio absent in production:** IF Onda is built for production, THEN the build shall contain no `/studio` route.
- **E08-REQ-06 — Schema:** Migrations shall create the nine v0.1 tables and the three course tables with RLS enabled and forced, as their pages define.
- **E08-REQ-07 — Rights from rows:** The access helpers shall read member status, soft delete and admin flag from current rows on every check (ADR-0010).
- **E08-REQ-08 — Member row:** WHEN Supabase Auth creates a user, the database shall add that user's `members` row.
- **E08-REQ-09 — Buckets:** Migrations shall create every private bucket that Onda uses, with no storage policy (ADR-0015, AD-8).
- **E08-REQ-11 — Access tests:** Each CRUD permission row shall have an integration test for the six ADR-0018 callers.
- **E08-REQ-12 — Sign-in:** WHEN an active member submits a valid email and password, Onda shall sign the member in and show the lesson list.
- **E08-REQ-13 — First password and name:** WHEN a member without a display name signs in, Onda shall require a new password and a display name first.
- **E08-REQ-14 — Inactive sign-in:** IF a suspended or removed member signs in, THEN Onda shall sign that member out.
- **E08-REQ-15 — Next check:** IF the operator suspends or removes a member, THEN the server shall deny that member's next protected request in an open session.
- **E08-REQ-16 — Own names and language:** Onda shall let a member change their own display name, nickname and interface language, and nothing else on their row.
- **E08-REQ-17 — Seed accounts:** The seed shall create one admin and one member through the Auth Admin API.
- **E08-REQ-18 — Result shape:** Every Server Action shall return the AD-10 result shape with an error code from one registry.
- **E08-REQ-19 — Sign-out:** WHEN a member signs out, Onda shall end the session and show the sign-in screen.
- **E08-REQ-20 — Auth outage:** IF Supabase Auth is unreachable, THEN Onda shall show the `unavailable` state and keep the member signed in.
- **E08-REQ-21 — Email link:** WHEN a member follows a valid invitation or recovery link, Onda shall ask the member to set a password.
- **E08-REQ-22 — Invalid link:** IF an email link is invalid or expired, THEN Onda shall tell the member to ask the operator for a fresh email.
- **E08-REQ-23 (OKR-5) — Recovery keeps rights:** WHEN a member sets a new password through recovery, Onda shall keep that member's status and admin right unchanged.
- **E08-REQ-26 — Email code:** WHERE the operator sets `ONDA_SIGN_IN=otp`, Onda shall sign a member in with an 8-digit code sent by email in place of a password.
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
- **E08-REQ-37 — Visitor language:** WHEN a visitor picks a language on the sign-in or sign-up screen, Onda shall show that browser's signed-out screens in that language.
- **E08-REQ-38 — Member choice wins:** WHERE a member has a saved language, Onda shall use the saved language in place of the visitor's choice.
- **E08-REQ-39 — First language:** WHEN a new member has no saved language, Onda shall keep the language the visitor picked on that browser.
- **E08-REQ-40 — Password typed twice:** IF the two password entries differ, THEN Onda shall keep the current password.
- **E08-REQ-41 — Way in for an existing account:** WHEN a person signs up with an email that has an account, Onda shall send that email its usual way in.
- **E08-REQ-42 — Address interval:** IF an address signs up twice within 60 seconds, THEN Onda shall send one email.
- **E08-REQ-43 — Installation limit:** IF 120 addresses signed up within the last hour, THEN Onda shall answer that sign-up is unavailable.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Project runs locally and in CI | E08-REQ-01, E08-REQ-02, E08-REQ-03 | None | None |
| **2** | Mock studio for every learner screen | E08-REQ-04, E08-REQ-05 | INV-6 | None |
| **3** | Spike on four unverified points | None (feeds 2.2, 1.2 and the release gate) | None | None |
| **4** | Schema, access helpers and access tests | E08-REQ-06 to E08-REQ-09, E08-REQ-11 | INV-6 | None |
| **5** | Sign-in, first password, names and language | E08-REQ-12 to E08-REQ-20 | INV-1 | OKR-5 |
| **6** | Email invitation and recovery (after MVP) | E08-REQ-21, E08-REQ-22, E08-REQ-23 | None | OKR-5 |
| **9** | Sign-in with an email code, and the email templates | E08-REQ-26 | INV-1 | OKR-5 |
| **10** | Sign-up by company email | E08-REQ-27 to E08-REQ-36, E08-REQ-40 to E08-REQ-43 | None | OKR-5 |
| **11** | Language choice before sign-in | E08-REQ-37, E08-REQ-38, E08-REQ-39 | None | OKR-5 |

## Done when

- `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration` and `npm run test:e2e` pass locally and in CI.
- A fresh local stack reaches a seeded, signed-in lesson list through migrations, the seed and environment variables only.
- Integration tests prove each CRUD permission row, including suspension and removal in an open session.
- The spike's findings file answers its four questions, and any ADR-0013 or ADR-0015 amendment is written.
- A learner outside the project team completes invitation, sign-in and recovery on the deployed installation (OKR-5).

## Boundaries

- Non-goal: a member directory, Onda screens for managing members, groups or a publisher role.
- Non-goal: sign-up open to every email, social sign-in and rate limits on sign-in.
- Non-goal: an Onda screen for the domain list. The operator edits it in Studio.
- Touch point: Supabase Studio — create, invite, recover, suspend and remove accounts, and set `is_admin`; owner: operator.
- Touch point: Supabase Auth — sessions and email delivery; owner: operator configuration.

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Account boundary
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Structural seed and operations
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/account-access.md
- adr — docs/adr/0047-sign-up-as-self-service-invitation.md
- workflow — docs/workflows/invite-member.md
- workflow — docs/workflows/recover-account.md
- workflow — docs/workflows/change-member-access.md
- workflow — docs/workflows/remove-member.md
- workflow — docs/workflows/change-admin-access.md
- data-model — docs/data-models/public/README.md

## Notes

- Decision (2026-12-21): The maintainer asked for a scaffold story (1), a mock-studio story (2) and a schema story (4) before the first journey story. They stay separate stories.
- Decision (2026-12-21): The spike (3) waits only on the scaffold. Uploads (2.2) and deploy (1.2) wait on it. The MVP stories do not, because MVP video is link only and the manual quiz action keeps lessons usable without `ended` (ADR-0013).
- Decision (2026-12-21): The schema story builds all twelve tables at once, because every access helper and test spans them.
- Decision (2026-12-21): Email invitation and recovery (6) sit after the MVP boundary. MVP accounts come from the seed or from Studio.
- Dropped: E08-REQ-10 (database rules for every role, 2026-12-21). ADR-0019 is rejected; RLS and server code enforce the rules.
- Decision (2026-12-25): Sign-up by company email joins this epic as story 10. The initiative Notes hold the rules the maintainer set.
- Decision (2026-12-26): A refused person reads a clear message. The domain list gates sign-up only; an invitation does not read it.
- Decision (2026-12-26): The mock for the sign-up screen is built in `/studio` before the production screen, at the maintainer's request.
- Decision (2026-12-26): A listed address that already has an account gets the same answer as a new one. The maintainer approved the flow.
- Decision (2026-12-26): A visitor can change the language before sign-in (story 11). Many phones are set to English while their owner reads Vietnamese. ADR-0048 holds the mechanism.
- Decision (2026-12-26): The sign-up link shows only while the domain list holds a row. The maintainer approved the flow.
- Decision (2026-12-26): A member types a new password twice, at the maintainer's request. The sign-up screen keeps one field: a password set before the address is proved would let another person take the account.
- Decision (2026-12-26): Two reviews and a manual session found a stuck account and no limit on sign-up. E08-REQ-41 to E08-REQ-43 answer them.
- Decision (2026-12-26): A member on a listed domain may get a recovery email through sign-up, without the operator. The maintainer accepted it with ADR-0047 and ADR-0048.
