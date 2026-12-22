---
title: "Session — Sign in with an email code, happy path"
type: session-note
mode: smoke
mission: "With ONDA_SIGN_IN=otp, a named member and a first-run member each sign in with the code from a real local email"
app: Onda web
date: 2026-12-22
environment: local dev (`ONDA_SIGN_IN=otp next dev` on port 3106), local mail catcher, seed state: fresh reset at the start and after
accounts_used: [member@example.test (member), first-run@example.test (member)]
timebox: 15 minutes
status: complete
---

# Session — Sign in with an email code, happy path

Commit `d06152c`. Oracles: [account access](../../features/account-access.md), [sign in with an email code](../../workflows/sign-in-with-code.md). Built-in browser at 375 × 812, English interface.

## Results

| Case | Steps | Status | Evidence |
| --- | --- | --- | --- |
| Named member signs in | Enter the email, read the code in the mail catcher, enter it | PASS | Step 2 shows "If member@example.test has an account, we sent it a 6-digit code." with the code field focused. The code opens `/` with the member's name. |
| The email | Open the message in the mail catcher | PASS | Subject "Mã đăng nhập Onda · Your Onda sign-in code". The body shows one 6-digit code, Vietnamese then English. |
| Sign out | Profile, Sign out | PASS | Returns to `/sign-in`, which asks for the email only. |
| First-run member | Enter the email and the code | PASS | Opens `/set-password` with one field, "Display name", and no password field. Saving a name opens `/` with that name. |
| Named member opens `/set-password` | Navigate there while signed in | PASS | Redirects to `/`. |

No console errors.

## Observations

- The logo in the email did not load: the local Site URL points at port 3000 and the app ran on 3106. The alt text "onda" showed on the violet band.
- On the name-only first-run screen no field has focus on arrival (`document.activeElement` is `BODY`).

## Not covered

Wrong, used and expired codes, "Send a new code", "Use another email", an unknown email, a suspended member, invitation and recovery links in code mode, Vietnamese interface, wide screens, real mail clients. Integration tests cover the server side of the first six.
