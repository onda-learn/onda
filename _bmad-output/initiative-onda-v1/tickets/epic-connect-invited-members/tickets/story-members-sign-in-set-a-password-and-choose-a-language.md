---
id: 5
type: story
title: "Members sign in, set a password and choose a language"
parent: epic-connect-invited-members
covers: [E08-REQ-12, E08-REQ-13, E08-REQ-14, E08-REQ-15, E08-REQ-16, E08-REQ-17, E08-REQ-18, E08-REQ-19, E08-REQ-20]
okrs: [OKR-5]
invariants: [INV-1]
context:
  - docs/features/account-access.md
  - docs/workflows/change-member-access.md
  - docs/workflows/remove-member.md
  - docs/data-models/public/members.md
  - docs/adr/0010-member-rights.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - docs/development-guide/implementation-rules.md
after: [2, 4]
refined: true
hitl: false
risk: high
---

# Members sign in, set a password and choose a language

## Description

A member whose account comes from the seed or from Studio signs in on a phone. On first sign-in they set their own password and a display name. They can switch language and sign out. A suspended or removed member loses access at the next request.

## Requirements

- **E08-REQ-12.1 — Sign-in:** WHEN an active member submits a valid email and password, Onda shall sign the member in and open the lesson list.
- **E08-REQ-12.2 — Wrong credentials:** IF the email or password is wrong, THEN Onda shall show one message that names neither field.
- **E08-REQ-13.1 — First run:** WHEN a member with no display name signs in, Onda shall show the set-password screen before any lesson.
- **E08-REQ-13.2 — Name rule:** IF the display name is blank or longer than 80 characters, THEN Onda shall refuse the form and keep the input.
- **E08-REQ-14.1 — Inactive sign-in:** IF a suspended or removed member signs in, THEN the sign-in action shall sign that member out and say access is unavailable.
- **E08-REQ-15.1 — Next request:** IF a member is suspended or removed during a session, THEN the next protected page or action shall return `forbidden` and show the access-lost state.
- **E08-REQ-16.1 — Language switch:** WHEN a member picks `vi` or `en`, Onda shall save it on their row and render every string in that language.
- **E08-REQ-16.2 — Locale order:** Onda shall pick the saved choice, then the browser language, then the installation default.
- **E08-REQ-16.3 — Names:** Onda shall let a member edit their display name and nickname.
- **E08-REQ-16.4 — No rights fields:** The profile screen shall offer no status or admin field.
- **E08-REQ-17.1 — Seed accounts:** The TypeScript seed shall create one admin and one named member through the Auth Admin API, with test passwords in the example env file.
- **E08-REQ-17.2 — First-run account:** The seed shall create one more member with no display name, for the first-run test.
- **E08-REQ-12.3 — Home route:** WHEN sign-in succeeds, Onda shall open the authenticated home route, which story 1.1 fills with the lesson list.
- **E08-REQ-18.1 — Result shape:** Every action of this story shall return `{ success, data }` or `{ success, error }` with a code from the registry in `server/result.ts`.
- **E08-REQ-18.2 — Thin actions:** Each Server Action shall check the session, validate input with one Zod schema and call one service function.
- **E08-REQ-18.3 — Hidden errors:** IF a database error occurs, THEN the action shall log it server-side and return a registry code only.
- **E08-REQ-19.1 — Sign-out:** WHEN a member signs out, Onda shall end the session and show the sign-in screen.
- **E08-REQ-20.1 — Bad token:** IF the session token fails verification, THEN Onda shall treat the member as signed out.
- **E08-REQ-20.2 — Auth outage:** IF Supabase Auth is unreachable, THEN Onda shall show the `unavailable` state and keep the session.

## Invariants & Boundaries

- Binding invariants: `INV-1` (voluntary learning): sign-in shows no overdue work or reminder.
- Must not change: the database rules of 8.4.
- Must not add: public signup, email invitation or recovery screens (story 8.6), or a member directory.
- Screens match the sign-in and set-password mocks of story 8.2.

## Verification

Build sequence: the sign-in and set-password mocks exist in `/studio` (8.2), and this story first adds mocks for the profile and language screen, the sign-in error and the `unavailable` state; `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-12.1, 13.1, 16.1, 19.1 | Seeded member at a phone viewport: sign in, set password and name, switch to English, sign out | Lesson list, then sign-in screen; strings in English | Browser — `npm run test:e2e` (release check 2 sign-in part) |
| E08-REQ-12.2 | Wrong password | One generic message; no session | Integration — `npm run test:integration` |
| E08-REQ-13.2 | Display name of 81 characters | `invalid`; row unchanged | Integration |
| E08-REQ-14.1 | Suspended member signs in | Signed out; `forbidden` | Integration (release check 9) |
| E08-REQ-15.1 | Member session open; operator sets status `suspended`; next action | `forbidden` | Integration (release check 9) |
| E08-REQ-15.1 | Same with soft delete | `forbidden` | Integration |
| E08-REQ-16.2 | No saved choice, browser `en`, default `vi` | English | Unit — `npm run test:unit` |
| E08-REQ-16.3 | Member action tries to set `is_admin` | Refused | Integration |
| E08-REQ-17.1 | `npx supabase db reset` then seed | Admin and member can sign in | Integration |
| E08-REQ-18.3 | Forced database error | Action returns a registry code; no SQL text in the response | Unit |
| E08-REQ-20.1, 20.2 | Bad token; Auth URL unreachable | Signed out; `unavailable` with session kept | Unit |

Verify: At a phone viewport, sign in as the seeded member, set a password and display name, switch language, sign out; then suspend the member in Studio and see the next request fail.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- feature — docs/features/account-access.md, section Names
- workflow — docs/workflows/change-member-access.md
- design — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md, section Component patterns
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-2, AD-10, AD-12)
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): MVP accounts come from the seed or Studio. A member sets their own password on first sign-in, because email links wait for story 8.6.
- Assumption: "No display name" is the first-run signal, because a Studio-created account starts with a password the operator chose and a `NULL` display name.
- Docs sync: mark the sign-in and names parts of `docs/features/account-access.md` `Built`.
- Release checks: check 2 sign-in part (browser); check 9 suspension and removal at the action level (integration).
