---
title: "Set-password refuses the current password with \"at least 8 characters\""
type: bug-report
severity: low
status: fixed
created: 2026-12-23
found_in: "2026-12-23-may-memory-session.md"
commit: 0c06eb7
---

# Set-password refuses the current password with "at least 8 characters"

## What happens

On `/set-password`, a 17-character password is refused with "Use at least 8 characters." A different 23-character password is accepted at once.

## Expected

`docs/features/account-access.md` and the screen's own hint: the only stated rule is the length. A password that meets it is accepted, or the message names the real reason.

## Steps

1. Sign in as `first-run@example.test` with the seed password (`supabase/seed.ts`, `LOCAL_PASSWORD`). The page is `/set-password`.
2. Fill display name, nickname and avatar. Enter the same seed password in "Password". Tap "Save and continue".
3. The page shows "Use at least 8 characters." Repeat once: same result (2 of 2).
4. Enter any other password of 8 or more characters. The save succeeds and the home page opens.

## Evidence

- ![The error under a 17-character password](../screenshots/2026-12-23-may-memory/session-01-set-password-misleading-error.jpg)
- The request is `POST /set-password` and returns 200 with the form state; the console shows no error.

## Root-cause hypothesis

The server refuses a new password equal to the current one and the form maps that refusal to the length message. The earlier session [2026-12-22-daily-review-session.md](../manual-sessions/2026-12-22-daily-review-session.md) read the Auth log for the same step: `422 same_password: New password should be different from the old password`. This session did not read the Auth log.

## Suggested regression check

Integration or browser test: submit the current password on `/set-password` and expect a message that says the password must be new, not a length message.
