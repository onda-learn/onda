---
title: Run Onda on Vercel
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-25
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

- A published [release](https://github.com/onda-learn/onda/releases). The steps use `0.4.0`.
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
   git switch -c production v0.4.0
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
   docker run --rm --env-file .env ghcr.io/onda-learn/onda:0.4.0 node server/migrations/main.ts
   ```

6. Set up Supabase Auth as in step 6 of [Install Onda](install-onda.md#flow).
7. In Vercel, import the fork.
   - Keep the root directory at the repository root.
   - Add every setting of `.env` except `ONDA_VERSION`, for the Production environment only.
   - Add `ENABLE_EXPERIMENTAL_COREPACK` with the value `1`. Vercel then uses the pnpm version in `package.json`.
   - Deploy.
8. In the project settings, check that the production branch is `production`. Add the domain, and use it as the Site URL in Supabase Auth.
9. Check that `https://<address>/api/health` answers `{"version":"0.4.0","database":"match"}`.
10. Open the project's Daemons page. Check that it shows one running `worker`, and that its log says `worker ready`.
11. Invite the first admin and load the starter course, as in the last two steps of [Install Onda](install-onda.md#flow).

## Upgrade

One script does the upgrade from a clone of the fork. It needs Git 2.38 or later, Docker, Node.js and the `.env` file of the installation. Run it on a computer that nobody else uses, because other users of that computer can read the database password while the backup runs. The steps use `0.9.0`, the first release that holds the script.

Members can see errors from the database change until the deployment ends.

1. Read the "Upgrade notes" of each release in between, in the [changelog](../../CHANGELOG.md). Change the settings in Vercel and in `.env`.
2. Back up the storage files. The script backs up the database only.
3. If your repository is private, check who commits in the clone. Vercel deploys a commit only when its author is a member of the Vercel team. The GitHub account of the author must be connected to that member's Vercel account. To see the author, run `git var GIT_AUTHOR_IDENT`. To change the author for this clone only, set `git config user.name` and `git config user.email`.
4. In the clone, switch to the `production` branch and get the release:

   ```bash
   git switch production
   git fetch https://github.com/onda-learn/onda.git tag v0.9.0
   ```

5. Run the script of that release with the version and the address of Onda:

   ```bash
   bash <(git show v0.9.0:scripts/upgrade-vercel.sh) 0.9.0 https://<address>
   ```

   The script shows the changelog and waits for `yes`. The script of a release after 0.10.0 also shows the author of its commit. An earlier script does not, so the check in step 3 is the only one. Then the script does these steps in order:
   - It saves the database in a new `onda-backup-…` folder beside the clone.
   - It brings the database to the release.
   - It merges the release and pushes the branch. Vercel deploys the web app and the worker.
   - It waits until `/api/health` reports the release and a matching database.
6. Repeat the check of step 10 above.
7. Move the backup folder to a safe place. It holds the personal data of members.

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
| The upgrade script stops before it asks for `yes`. | Nothing has changed. Fix the cause it prints and run it again. |
| The upgrade script stops after the backup. | Fix the cause it prints and run the same command again. The database can already be at the new release. |
| Vercel says that the Git author must have access to the project. | The database is already at the new release, so act soon. Ask a member of the Vercel team to add a commit to the deployed branch, or add the author to the team and deploy again. A new member can cost a seat. |
| The upgrade script reports a conflict. | The fork changed a file that the release also changed. Merge the release into `production` on your computer, resolve the conflict and commit. Do not push: Vercel would deploy before the database changes. Then run the script again. |
| You must go back after an upgrade. | Restore the backup, then deploy the earlier release. There is no downgrade. After several runs of the upgrade script, restore the backup folder that the script names. Then move the backup folders away from the clone, so that the next run does not name an old one. |
