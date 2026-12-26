---
title: Install Onda
type: how-to
status: draft
created: 2026-12-23
updated: 2026-12-26
related: [README.md, ../features/installation-and-upgrades.md, ../features/account-access.md, upgrade-onda.md, manage-accounts.md, ../adr/0037-one-image-and-database-command.md, ../adr/0039-starter-course.md]
tags: [installation, operator]
---

# Install Onda

**Built.**

## Purpose

Give an organization its own [installation](../features/installation-and-upgrades.md) of one Onda release.

## Prerequisites

- A Supabase project in a version the [release notes](../../CHANGELOG.md) name. Use a Supabase Cloud project or a [self-hosted stack](https://supabase.com/docs/guides/self-hosting/docker).
- A server with Docker and Docker Compose.
- A domain with HTTPS that forwards to port 3000. The proxy must write the caller's address as the last entry of `X-Forwarded-For`. Onda uses it to limit how often one address [connects an agent](../features/agent-access.md#connecting-an-agent). Keep port 3000 closed to the internet, because a direct caller can invent an address.
- An SMTP account for sign-in emails.
- Optional: a key for an OpenAI-compatible AI endpoint, or a local model. Without one, Onda runs without Mây.

## Flow

The operator does every step.

1. Choose a release from the [releases page](https://github.com/onda-learn/onda/releases) and read its notes. The steps below use `0.4.0`.
2. From Supabase, note four values:
   - the API address;
   - the publishable key;
   - the secret key;
   - the direct Postgres connection string.

   On Supabase Cloud the direct address needs IPv6. Without IPv6, use the session pooler string, port 5432. A transaction pooler address does not work.
3. On the server, fetch the two files of that release:

   ```bash
   curl -fsSLo compose.yaml https://raw.githubusercontent.com/onda-learn/onda/v0.4.0/compose.example.yaml
   curl -fsSLo .env https://raw.githubusercontent.com/onda-learn/onda/v0.4.0/.env.example
   ```

4. Fill in `.env`. The file explains each setting.
   - Set `ONDA_VERSION=0.4.0`.
   - Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` and `DATABASE_URL`.
   - Set the language and the sign-in method.
   - Set `ONDA_TIME_ZONE` to an IANA name. The default is `UTC`. An invalid name stops My Ocean with a clear error.
   - If you have a model, add the AI settings.
   - If you have a [tracing platform](../features/installation-and-upgrades.md#traces-of-agent-work), add the trace settings.
5. Bring the database to the release:

   ```bash
   docker compose run --rm web node server/migrations/main.ts
   ```

   The command prints each file it applies.
6. Set up Supabase Auth. [Email links](../../CONTRIBUTING.md#email-links) describes SMTP, the templates and the code length.
   - Turn off public signup. It stays off when the organization accepts [sign-up by company email](manage-accounts.md#open-or-close-sign-up).
   - Set the Site URL to Onda's public address.
   - Add `<address>/auth/confirm` to the redirect list.
   - Set SMTP and the three email templates.
   - If `.env` sets `ONDA_SIGN_IN=otp`, set the email code length to 8.
7. Raise the file size limit of Supabase Storage. It starts at 50 MB, and Onda takes [videos up to 500 MB](../features/lesson-media.md#sending-a-video-file).
   - On Supabase Cloud, open the project's Storage settings and set the global file size limit to 500 MB. The Free plan stays at 50 MB.
   - On a self-hosted stack, set `FILE_SIZE_LIMIT` of the `storage` service to `524288000` in its Compose file. Then start the service again.
8. Start the web app and the worker:

   ```bash
   docker compose up -d
   ```

9. Check the version report:

   ```bash
   curl -fsS https://<address>/api/health
   ```

   It answers `{"version":"0.4.0","database":"match"}`.
10. [Invite](manage-accounts.md#invite-a-member) the first member and [grant them admin rights](manage-accounts.md#grant-or-revoke-admin-rights).
11. Optional. Load the [starter course](../features/installation-and-upgrades.md#the-starter-course):

    ```bash
    docker compose run --rm web node server/starter/main.ts
    ```

    The command loads the course in the language of `ONDA_DEFAULT_LOCALE`. To choose the language, add `en`, `vi` or both. The command prints one line for each course.

    The command is the same for Supabase Cloud and for a self-hosted stack. It reaches Supabase with `SUPABASE_URL` and `SUPABASE_SECRET_KEY`. You can therefore run it from any machine that has Docker and this `.env`:

    ```bash
    docker run --rm --env-file .env ghcr.io/onda-learn/onda:0.4.0 node server/starter/main.ts
    ```

## Result

The first admin signs in on a phone and sees the home page. The version report shows the release and a matching database.

## Failures

| What you see | What to do |
| --- | --- |
| The database command stops and names a file. | Fix the cause it prints and run it again. Files applied before that file stay applied. |
| The web app exits at start. | Read its log. The log names the missing setting. |
| The version report says `behind`. | Run the database command of the same release. |
| The version report says `ahead`. | The database belongs to a newer release. Set `ONDA_VERSION` to that release. |
| No email arrives. | Check SMTP and the redirect list in Supabase. |
| An author's agent says that the storage does not accept a file this large. | Raise the limit of step 7. |
| The starter command says there is no admin. | It wrote nothing. Finish step 10, then run it again. |
| The starter command stops with an error. | It removed what it wrote. Fix the cause it prints and run it again. |
| The starter command says a course is a draft. | An earlier run was interrupted. In Supabase Studio, mark that course and its lessons as deleted. Then run the command again. |
