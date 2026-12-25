---
title: "Session — sign-up by company email and language before sign-in"
type: session-note
mode: verification
mission: "Verify sign-up by company email and the language choice before sign-in, using stories 10 and 11 and the account access page"
app: web
date: 2026-12-26
environment: "local dev (next dev), shared local database, not reset"
accounts_used: ["throwaway members on manual-signup.example"]
timebox: 60 minutes
status: complete
related: [../../features/account-access.md, ../../workflows/sign-up-with-company-email.md, ../../operator-guide/manage-accounts.md, ../bugs/BUG-2026-12-26-sign-up-unfinished-setup-no-new-email.md, ../bugs/BUG-2026-12-26-used-sign-up-link-says-ask-manager.md]
---

# Session — sign-up by company email and language before sign-in

Commit `87842ed` plus the uncommitted changes of `feat/sign-up-by-company-email`. Method: password. Driver: Playwright, headless Chromium, browser language English, 390x844 and 1440x900.

## Log and verdicts

| # | Check | Verdict | Evidence |
| --- | --- | --- | --- |
| 1 | Empty list | PASS | Table held 0 rows before and after. No link; `/sign-up` went to `/sign-in`. [shot](../screenshots/2026-12-26-sign-up-and-language/01_sign-in-empty-list-no-sign-up.png) |
| 2 | Operator guide, add a domain in Studio | PASS | Followed as written. Row confirmed by query. [form](../screenshots/2026-12-26-sign-up-and-language/02_studio-insert-domain-row.png) |
| 3 | Sign up, email, link, password, home | PASS, see environment note | [sign-in](../screenshots/2026-12-26-sign-up-and-language/03_sign-in-en-phone.png), [sign-up](../screenshots/2026-12-26-sign-up-and-language/04_sign-up-en-phone.png), [sent](../screenshots/2026-12-26-sign-up-and-language/05_sign-up-sent-en-phone.png), [email](../screenshots/2026-12-26-sign-up-and-language/06_email-sign-up-confirm.png), [set password](../screenshots/2026-12-26-sign-up-and-language/07_set-password-after-link-en.png), [home](../screenshots/2026-12-26-sign-up-and-language/10_home-after-sign-up-en.png). Subject says confirm; both languages present. |
| 4 | Unlisted domain | PASS | Clear message, no domain named, no email, no user in Studio. [screen](../screenshots/2026-12-26-sign-up-and-language/11_refused-en-phone.png), [Users](../screenshots/2026-12-26-sign-up-and-language/15_studio-users-no-refused-user.png) |
| 5 | Existing account | PASS | Same screen, no second email. [screen](../screenshots/2026-12-26-sign-up-and-language/14_existing-account-same-screen.png). An unconfirmed address got a second email. |
| 6 | Invalid input | PASS | Empty gave "Check your email and try again" ([shot](../screenshots/2026-12-26-sign-up-and-language/12_empty-submit.png)). No `@` and `lan@` were stopped by the browser ([shot](../screenshots/2026-12-26-sign-up-and-language/13_no-at-sign.png)). Upper case accepted. Subdomain refused. |
| 7 | Operator invitation, unlisted domain | PASS | Sent from Studio. It reads as an invitation and ends on the home page. [email](../screenshots/2026-12-26-sign-up-and-language/16_email-operator-invitation.png), [set password](../screenshots/2026-12-26-sign-up-and-language/24_operator-invite-set-password.png) |
| 8 | Delete the domain row | PASS | 0 rows left. Link gone, `/sign-up` redirects, the member still signs in. [Studio](../screenshots/2026-12-26-sign-up-and-language/28_studio-delete-domain-row.png), [sign-in](../screenshots/2026-12-26-sign-up-and-language/29_sign-in-after-domain-removed.png) |
| 9 | Language | PASS | Choice kept after reload, on sign-up, refusal and first run. After sign-out the page kept the member's language. [sign-in](../screenshots/2026-12-26-sign-up-and-language/17_sign-in-vi-after-reload.png), [sign-up](../screenshots/2026-12-26-sign-up-and-language/18_sign-up-vi-phone.png), [refused](../screenshots/2026-12-26-sign-up-and-language/19_refused-vi-phone.png), [sent](../screenshots/2026-12-26-sign-up-and-language/20_sign-up-sent-vi-phone.png), [first run](../screenshots/2026-12-26-sign-up-and-language/21_first-run-vi.png), [home](../screenshots/2026-12-26-sign-up-and-language/22_home-vi.png), [back to English](../screenshots/2026-12-26-sign-up-and-language/23_sign-in-after-member-chose-en.png) |
| 10 | Look and copy against the mocks | PASS with observations | Production matches the mocks. No horizontal overflow, no control under 44 px high, visible focus ring, labelled fields and language group. No console error, only a Next.js LCP warning for `may.svg`. [en](../screenshots/2026-12-26-sign-up-and-language/25_prod-vs-mock-phone-en.png), [vi](../screenshots/2026-12-26-sign-up-and-language/25_prod-vs-mock-phone-vi.png), [wide](../screenshots/2026-12-26-sign-up-and-language/26_prod-vs-mock-wide.png), [mock states](../screenshots/2026-12-26-sign-up-and-language/27_mock-states-vi.png) |

## Findings

| # | Verdict | Summary | Filed as |
| --- | --- | --- | --- |
| 1 | FAIL, medium | No new email after the link was opened and no password was set | [report](../bugs/BUG-2026-12-26-sign-up-unfinished-setup-no-new-email.md) |
| 2 | FAIL, medium | A used link says to ask the manager and offers no way to sign up | [report](../bugs/BUG-2026-12-26-used-sign-up-link-says-ask-manager.md) |

## Observations for human review

- Local only: email links point to `127.0.0.1:3000`, and the dev server redirects to `localhost:3000`. The session cookie stays on `127.0.0.1`, so the literal link lands on sign-in. The session replaced the host with `localhost`. This route is not new in this branch.
- Keyboard and screen reader: focus drops to `body` after submit. "Check your email" is not announced. The refusal is an alert, but the field has no `aria-describedby` for it and no visible error style. [refused](../screenshots/2026-12-26-sign-up-and-language/11_refused-en-phone.png)
- The Vietnamese copy reads naturally. Two options: "Email này không phải email của tổ chức" for the refusal, and "Onda sẽ gửi…" in the hint.
- "Powered by Onda" stays English on the Vietnamese screens.

## Open questions

- A new member who chose Vietnamese before sign-in has no saved language. On another device they get that browser's language. Is that intended?
- Does a production build behind a proxy redirect email links to the right host?

## Automation candidates

- Sign up, open the link, sign up again: an email arrives (integration).
- A used sign-up link offers sign-up (browser).

## Coverage map

- **Visited:** `/sign-in`, `/sign-up`, `/auth/confirm`, `/set-password`, home, `/profile`, `/language`, their Studio mocks, Studio table editor and Users.
- **Not tested:** the emailed-code method (`ONDA_SIGN_IN=otp`), a real expired link, the unavailable state on the real route, email clients, a real phone, a real screen reader, dark mode.

## Cleanup

Deleted the 6 users and member rows of `manual-signup.example`, its domain row and its emails. Members and users were deleted with SQL.
