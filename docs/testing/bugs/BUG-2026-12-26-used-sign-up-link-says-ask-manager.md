---
title: "BUG: A used sign-up link tells the person to ask the manager, not to sign up again"
type: bug-report
severity: medium
app: web
route: /set-password?link=invalid
date: 2026-12-26
session: 2026-12-26-sign-up-and-language-session.md
status: fixed
---

# BUG: A used sign-up link tells the person to ask the manager, not to sign up again

## Environment

| Field | Value |
| --- | --- |
| App / route | web, `/set-password?link=invalid`, password sign-in |
| Account | Address created by sign-up |
| Commit | `87842ed` plus the uncommitted changes of `feat/sign-up-by-company-email` |
| Reproduced | 1/1 for the used link; the route is static for any invalid link |

## Steps to reproduce

1. Sign up and open the link from the email.
2. Open the same link again.

## Expected

The page sends the person back to sign-up. [The workflow](../../workflows/sign-up-with-company-email.md) says they sign up again.

## Actual

"This link no longer works. Ask your Onda manager for a new email." The only link on the page leads to `/`.

## Evidence

- Screenshot: the used-link page after a sign-up.
  ![Used link asks for the manager](../screenshots/2026-12-26-sign-up-and-language/09_used-link.png)
- Deterministic signal: the links inside `main` were `['/']`.

## Suggested regression check

Browser test: open a used sign-up link and assert a way to sign-up.

## Fix

The page for an invalid link now offers sign-up while sign-up is open, and signing up again sends a fresh email. PR #89 holds the change.
