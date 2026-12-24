---
title: Run Onda on Vercel
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How an operator installs and upgrades Onda on Vercel with Supabase Cloud, without a server."
audience: [operator]
shipped: false
related: [README.md, ../features/installation-and-upgrades.md, install-onda.md, upgrade-onda.md, ../adr/0041-vercel-deployment.md]
tags: [installation, upgrade, vercel, operator]
---

# Run Onda on Vercel

**Planned.** These steps have not been checked on a real Vercel project.

## Purpose

Give an organization its own [installation](../features/installation-and-upgrades.md) on Vercel and Supabase Cloud. [ADR-0041](../adr/0041-vercel-deployment.md) explains the setup.

## Prerequisites

- A published [release](https://github.com/onda-learn/onda/releases). The steps use `0.3.0`.
- A Vercel plan that allows the organization's use. The Hobby plan is for personal, non-commercial use. Its quota does not cover a worker that runs all month.
- A Supabase Cloud project, in a region close to a Vercel region.
- A computer with Git and Docker, for the database commands.
- An SMTP account for sign-in emails.
- Optional: a key for an OpenAI-compatible AI endpoint.

## Install

The operator does every step.

1. Fork the repository on GitHub with all its branches and tags. A fork of a public repository is public: commit no secret.
2. In a clone of the fork, create the `production` branch from the release:

   ```bash
   git switch -c production v0.3.0
   cp vercel.example.json vercel.json
   ```

3. Prepare the branch for Vercel.
   - In `vercel.json`, set the Vercel region nearest to the database. Set it in both `regions` and `instances`.
   - Commit and push the branch.
   - Make it the default branch of the fork.
4. On your computer, copy `.env.example` to `.env`. Fill it in as [Install Onda](install-onda.md#flow) describes. For `DATABASE_URL`, use the **session pooler** string of Supabase, port 5432.
   - Vercel cannot reach the direct address, which needs IPv6.
   - The transaction pooler, port 6543, does not work.
5. Bring the database to the release:

   ```bash
   docker run --rm --env-file .env ghcr.io/onda-learn/onda:0.3.0 node server/migrations/main.ts
   ```

6. Set up Supabase Auth as in step 6 of [Install Onda](install-onda.md#flow).
7. In Vercel, import the fork.
   - Keep the root directory at the repository root.
   - Add every setting of `.env` except `ONDA_VERSION`, for the Production environment only.
   - Add `ENABLE_EXPERIMENTAL_COREPACK` with the value `1`. Vercel then uses the pnpm version in `package.json`.
   - Deploy.
8. In the project settings, check that the production branch is `production`. Add the domain, and use it as the Site URL in Supabase Auth.
9. Check that `https://<address>/api/health` answers `{"version":"0.3.0","database":"match"}`.
10. Open the project's Daemons page. Check that it shows one running `worker`, and that its log says `worker ready`.
11. Invite the first admin and load the starter course, as in the last two steps of [Install Onda](install-onda.md#flow).

## Upgrade

Members can see errors between steps 3 and 4.

1. Read the "Upgrade notes" of each release in between, in the [changelog](../../CHANGELOG.md). Change the settings in Vercel and in `.env`.
2. Back up the Supabase database and the storage files.
3. Run the database command of step 5 above with the new version.
4. Merge the release and push. Vercel deploys the web app and the worker:

   ```bash
   git fetch https://github.com/onda-learn/onda.git tag v0.3.0
   git switch production
   git merge v0.3.0
   git push
   ```

5. Repeat the two checks of steps 9 and 10 above.

## Result

The first admin signs in on a phone and Mây answers a message.

## Failures

| What you see | What to do |
| --- | --- |
| The build cannot pull the image. | Check that the release exists and that its image is public. |
| The worker cannot reach the database. | Check that `DATABASE_URL` is the session pooler string. |
| Mây does not answer. | Read the worker's log, then check the AI settings. |
| A setting changed and nothing happened. | Deploy again. Vercel applies settings to new deployments only. |
| The daemon does not stay up. | Set the `worker` instances in `vercel.json` to `{}`. Run the [worker service](../../compose.example.yaml) on a container host with the same `.env`. |
| You must go back after an upgrade. | Restore the backup, then deploy the earlier release. There is no downgrade. |
