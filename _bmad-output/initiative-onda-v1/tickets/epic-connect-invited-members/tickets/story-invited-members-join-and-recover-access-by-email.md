---
id: 6
type: story
title: "Invited members join and recover access by email"
parent: epic-connect-invited-members
covers: [E08-REQ-21, E08-REQ-22, E08-REQ-23]
okrs: [OKR-5]
invariants: []
context:
  - docs/workflows/invite-member.md
  - docs/workflows/recover-account.md
  - docs/features/account-access.md
  - docs/development-guide/implementation-rules.md
after: [5]
refined: true
hitl: false
risk: medium
---

# Invited members join and recover access by email

## Description

After the MVP boundary. An invitation or recovery email sent from Studio links back to Onda, where the member sets a password and keeps their rights. An invalid link tells them to ask the operator for a fresh email.

## Requirements

- **E08-REQ-21.1 — Callback:** WHEN a member follows a valid invitation or recovery link, the callback route shall start a session and open the set-password screen.
- **E08-REQ-21.2 — Invitation name:** WHEN an invited member sets a first password, Onda shall require a display name of 1 to 80 characters.
- **E08-REQ-22.1 — Invalid link:** IF a link is invalid, used or expired, THEN Onda shall show a message to ask the operator for a fresh email.
- **E08-REQ-23.1 (OKR-5) — Rights kept:** WHEN a member sets a new password through recovery, the database shall keep their `status` and `is_admin` unchanged.
- **E08-REQ-23.2 — Operator steps:** `CONTRIBUTING.md`, section "Email links", shall list the redirect URL and SMTP settings the links need.

## Invariants & Boundaries

- Must not change: sign-in and first-run behavior of story 8.5.
- Screens reuse the set-password mock of story 8.2.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-21.1, 21.2 | Invite through the Admin API; open the link from the local mail catcher at a phone viewport | Set-password screen, then lesson list | Browser — `npm run test:e2e` (release check 2 recovery part) |
| E08-REQ-21.1 | Recovery link for an existing member | Set-password screen, then lesson list | Browser |
| E08-REQ-22.1 | Expired or reused link | Fresh-email message; no session | Integration — `npm run test:integration` |
| E08-REQ-23.1 | Admin recovers access | `is_admin` still true | Integration |

Verify: Send an invitation and a recovery email locally; each link leads to the set-password screen and then the lesson list.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- workflow — docs/workflows/invite-member.md
- workflow — docs/workflows/recover-account.md
- feature — docs/features/account-access.md, section Account changes
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): After the MVP boundary, not cut. Self-hosted invitation support comes from the spike (8.3).
- Docs sync: mark the invitation and recovery workflows `Built`.
- Release checks: completes check 2's recovery part.
- The OKR-5 test with a learner outside the project team runs at the release gate on the deployed installation (1.2), not in this story.
