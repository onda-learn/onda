---
title: "Testing — Environment Knowledge for Onda's Local Dev Stack"
type: reference
status: draft
created: 2026-12-21
updated: 2026-12-21
related:
  - environment.toml
  - verification-queries.md
tags: [testing, environment, local-dev, seed-data]
---

# Environment Knowledge

This file is the context and knowledge layer over `environment.toml`. The TOML holds every
machine-shaped fact — ports, URLs, credentials, account list, preflight commands; this file
never repeats a number the TOML already holds. What lives here instead: what's currently
true about the running app that a config file can't express, the durable how-tos, and the
judgment calls a testing session needs before it can trust what it sees.

## Current state (snapshot — rewrite, don't append)

_Last verified: 2026-12-22_

- Built: sign-in by password or, with `ONDA_SIGN_IN=otp`, by a 6-digit email code (read it in the mail catcher), invitation and recovery by email, first-run password and display name, language switch, profile with avatars, sign-out.
- Built: home with the reef and "keep learning", lesson list by course and lecture, course map, video and quiz activities, server scoring, progress, resume, summary, review, My Ocean, admin preview of a draft by its link.
- Built: Mây in a lesson (card on video, quiz and summary; full-screen conversation; fixed replies on three topics; answers about Onda). It appears only when a model is configured. Not built: Mây on the home page, admin forms, uploaded video.
- Content comes from the seed only: one course, three published lessons, one draft. Most sample Videos carry the speaker's own words as the transcript. Two carry a short sample written for the lesson, not the words of the video, and the draft's Video has none. Lesson ids change at every `db:reset`; find them by title.
- Videos are YouTube embeds. Playback needs internet access. Each video screen has a manual action that opens the next quiz.
- Mây needs a second process, `npm run worker`, and model settings. The settings for local use live in the git-ignored `.env.ai.local`; never print its contents. With them loaded, every run calls a real model and costs money.
- One local database serves every checkout. A worker attached to it takes any queued run, also one from an automated test of another checkout. Run a session with a real model only when no automated run uses the database.
- `/studio` holds dev-only mocks of every screen. It is not the product; never test it as the app.
- `next dev` may append a block to `AGENTS.md`. Revert it; never commit it.

**Update rule:** whoever lands a change that makes any bullet above stale rewrites this
section in place (don't append a new dated block) and bumps this date + `[project].updated`
in `environment.toml`.

## Authentication — how to get an authenticated state

1. Open `/sign-in` on the web app.
2. Enter an account email from `environment.toml` and the local password named by `[auth].password_source`.
3. A member with a display name lands on `/lessons`. The first-run account lands on `/set-password`.

Sign out from `/profile`. A session is a cookie; a new browser context starts signed out.

## Project conventions a session must judge by

- One organization per installation. There are no tenants.
- A member's attempts and progress are readable by that member only. An admin reading them is a Critical finding.
- The server scores answers. The key, or another choice's explanation, in any response or page source before Check is a Critical finding.
- An attempt is stored per Check, including retries. Progress is stored once per completed activity.
- A draft preview by an admin stores no attempt and no progress.
- Lessons and courses are soft-deleted (`deleted_at`). Members and files too.
- The language comes from the member's saved choice, never from the URL.
- Oracles, strongest first: `docs/features/`, `docs/workflows/`, the ticket under `_bmad-output/initiative-onda-v1/tickets/`, then the design system skill and `docs/brand/`. Current behavior is never an oracle.

## Reporting & evidence

The `[outputs]` dirs in the TOML say *where*; this section says *how* this project stores
and consumes test artifacts — every project does this differently, so a session must not
assume.

- Session notes, bug reports and screenshots are committed to git under `docs/testing/`.
- No tracker. The maintainer reads the markdown in the repository.
- Write reports in English. Never name private projects, clients or companies: the repository is public.
- Keep every session's notes. Remove screenshots that no report links to.

## Ground rules

- **Local dev only.** Never point a session at anything but the hosts in `environment.toml`.
- **Database is read-only from a testing session.** Verify state with `SELECT` via `psql`
  (see `verification-queries.md`) — never `INSERT`/`UPDATE`/`DELETE` directly. A session
  that mutates the DB outside the app under test invalidates its own findings for anyone who
  reruns the same steps.
- **If seed state is too dirty to trust, ask the user to run the project's database reset command** rather than
  hand-cleaning rows — a manual cleanup can silently leave the DB in a state the seed script
  itself would never produce.
- **Never start services without user confirmation.** `db:reset` in particular is
  destructive — it resets and reseeds data a human may be mid-way through inspecting.

## Driving the browser — gotchas

- Keep browser profiles, scripts and scratch files outside the repository. A Chrome profile inside the project made Turbopack panic and `next dev` answered 500.
- The signed-out language follows the browser's `Accept-Language`, then `ONDA_DEFAULT_LOCALE`. `/sign-in` has no language control; the control is on `/language`, after sign-in.
- Real YouTube playback works in installed Google Chrome, not in a direct `/embed` URL (Error 153 without a referrer).
- The `N` badge at the bottom-left is the Next.js dev overlay. It is not part of the product.
