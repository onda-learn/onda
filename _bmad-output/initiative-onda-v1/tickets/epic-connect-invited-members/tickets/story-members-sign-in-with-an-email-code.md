---
id: 9
type: story
title: "Members sign in with an email code"
parent: epic-connect-invited-members
covers: [E08-REQ-26]
okrs: [OKR-5]
invariants: [INV-1]
context:
  - docs/features/account-access.md
  - docs/workflows/sign-in-with-code.md
  - CONTRIBUTING.md
after: [5, 6]
refined: true
hitl: false
risk: medium
---

# Members sign in with an email code

## Description

An operator can make the installation sign members in with a 6-digit code sent by email, in place of a password. One setting decides it for everyone.

## Requirements

- **E08-REQ-26.1 — One method:** The server-only setting `ONDA_SIGN_IN` shall choose `password` (default) or `otp` for the installation. The server shall refuse the other method's actions.
- **E08-REQ-26.2 — Code sign-in:** WHEN an active member enters their email and the 6-digit code from the email, Onda shall sign the member in.
- **E08-REQ-26.3 — No signup, no disclosure:** Onda shall create no account from a code request, and shall show the same screen and messages for an unknown email.
- **E08-REQ-26.4 — Bad code:** IF a code is wrong, used or expired, THEN Onda shall show one message and let the member ask for a new code.
- **E08-REQ-26.5 — First run:** WHEN a member without a display name signs in with a code, Onda shall show the first-sign-in screen with no password field.
- **E08-REQ-26.6 — Inactive sign-in:** IF a suspended or removed member enters a valid code, THEN Onda shall start no session.
- **E08-REQ-26.8 — First-sign-in profile:** In both sign-in methods, the first-sign-in screen shall ask for the display name and offer an optional nickname and an optional avatar.
- **E08-REQ-26.7 — Emails:** The repository shall hold Onda-styled templates for the sign-in code, the invitation and the password reset, in Vietnamese and English.

## Invariants & Boundaries

- Must not offer both methods on one installation.
- Must not show "OTP" or other system words on a learner screen.

## Verify

Integration tests take a code from the Auth Admin API and cover each requirement. Screen states are in the mock studio.
