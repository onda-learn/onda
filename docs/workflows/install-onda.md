---
title: Install Onda
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How an operator sets up a new Onda for an organization, from an empty Supabase project to the first admin."
audience: [operator]
shipped: true
related: [README.md, ../features/installation-and-upgrades.md, ../features/account-access.md, upgrade-onda.md, invite-member.md, change-admin-access.md, ../adr/0037-one-image-and-database-command.md, ../adr/0039-starter-course.md]
tags: [installation, operator]
---

# Install Onda

**Built.**

## Purpose

Give an organization its own [installation](../features/installation-and-upgrades.md) of one Onda release.

## Prerequisites

- A Supabase project in a version the [release notes](../../CHANGELOG.md) name: a Supabase Cloud project, or a [self-hosted stack](https://supabase.com/docs/guides/self-hosting/docker).
- A server with Docker and Docker Compose, and a domain with HTTPS that forwards to port 3000.
- An SMTP account for sign-in emails.
- Optional: a key for an OpenAI-compatible AI endpoint, or a local model. Without one, Onda runs without Mây.

## Flow

1. Choose a release from the [releases page](https://github.com/onda-learn/onda/releases) and read its notes. The steps below use `0.1.0`.
2. From Supabase, note the API address, the publishable key, the secret key and the direct Postgres connection string. On Supabase Cloud the direct address needs IPv6. Without IPv6, use the session pooler string, port 5432. A transaction pooler address does not work.
3. On the server, fetch the two files of that release:

   ```bash
   curl -fsSLo compose.yaml https://raw.githubusercontent.com/onda-learn/onda/v0.1.0/compose.example.yaml
   curl -fsSLo .env https://raw.githubusercontent.com/onda-learn/onda/v0.1.0/.env.example
   ```

4. Fill in `.env`. Each setting is explained there. Set `ONDA_VERSION=0.1.0`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, the language, the time zone and the sign-in method. Add the AI settings if you have a model, and the trace settings if you have a [tracing platform](../features/installation-and-upgrades.md#traces-of-agent-work).
5. Bring the database to the release:

   ```bash
   docker compose run --rm web node server/migrations/main.ts
   ```

   It prints each file it applies.
6. In Supabase Auth, turn off public signup. Set the Site URL to Onda's public address and add `<address>/auth/confirm` to the redirect list. Set SMTP and the three email templates as [Email links](../../CONTRIBUTING.md#email-links) describes. If `.env` sets `ONDA_SIGN_IN=otp`, also set Auth's email code length to match the release you run: 6 for 0.1.0, 8 for later releases. The same section says where.
7. Start the web app and the worker:

   ```bash
   docker compose up -d
   ```

8. Check the version report:

   ```bash
   curl -fsS https://<address>/api/health
   ```

   It answers `{"version":"0.1.0","database":"match"}`.
9. [Invite](invite-member.md) the first member and [grant them admin rights](change-admin-access.md).
10. Optional. Load the [starter course](../features/installation-and-upgrades.md#the-starter-course):

    ```bash
    docker compose run --rm web node server/starter/main.ts
    ```

    It loads the course in the language of `ONDA_DEFAULT_LOCALE`. Add `en`, `vi` or both to choose. It prints one line for each course.

    The command is the same for Supabase Cloud and for a self-hosted stack. It reaches Supabase with `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, so it runs from any machine that has Docker and this `.env`:

    ```bash
    docker run --rm --env-file .env ghcr.io/onda-learn/onda:0.1.0 node server/starter/main.ts
    ```

## Result

The first admin signs in on a phone and sees the home page. The version report shows the release and a matching database.

## Failures

- The database command stops and names a file: fix the cause it prints and run it again. Files applied before it stay applied.
- The web app exits at start: its log names the missing setting.
- The version report says `behind`: run the database command of the same release.
- The version report says `ahead`: the database belongs to a newer release. Set `ONDA_VERSION` to that release.
- No email arrives: check SMTP and the redirect list in Supabase.
- The starter command says there is no admin: finish step 9, then run it again. It wrote nothing.
- The starter command stops with an error: it removed what it wrote. Fix the cause it prints and run it again.
- The starter command says a course is a draft: an earlier run was interrupted. In Supabase Studio, mark that course and its lessons as deleted, then run it again.
