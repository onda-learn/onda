---
title: "BUG: Signing up again sends no email after the first link was opened and no password was set"
type: bug-report
severity: medium
app: web
route: /sign-up
date: 2026-12-26
session: 2026-12-26-sign-up-and-language-session.md
status: fixed
---

# BUG: Signing up again sends no email after the first link was opened and no password was set

## Environment

| Field | Value |
| --- | --- |
| App / route | web, `/sign-up`, password sign-in |
| Account | New address on a listed domain |
| Commit | `87842ed` plus the uncommitted changes of `feat/sign-up-by-company-email` |
| Reproduced | 2/2 |

## Steps to reproduce

1. List a domain in `public.signup_domains`.
2. Sign up with a new address on it.
3. Open the link from the email, then close the browser without saving a password.
4. In a new browser, sign up with the same address.

## Expected

The person can still get in. [The workflow](../../workflows/sign-up-with-company-email.md) says that a person with an invalid or used link "signs up again and follows the new link".

## Actual

Onda shows "Check your email". No email is sent. The old link shows "This link no longer works". The sign-in page has no self-service password reset. Only the operator can help, with a recovery email. That recovery path was not tested.

## Evidence

- Screenshot: the screen after the second sign-up.
  ![Check your email, although nothing was sent](../screenshots/2026-12-26-sign-up-and-language/08_resubmit-after-unfinished-setup-no-new-email.png)
- Deterministic signal: the mail catcher held 1 email for the first address before and after. It held 2 for the second address before and after. Both users had `email_confirmed_at` set and no display name.

## Root-cause hypothesis

Opening the link confirms the address. `server/privileged/signup.ts` then gets `email_exists` and answers success. A mail scanner that opens links would cause the same state. That was not tested.

## Suggested regression check

Integration test: sign up, verify the token, sign up again, then assert that an email reaches the address.

## Fix

Signing up again now sends a recovery email to an address that has an account. PR #89 holds the change.
