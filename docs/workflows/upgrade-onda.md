---
title: Upgrade Onda
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-24
description: "How an operator moves a running Onda to a newer release and keeps its data."
audience: [operator]
shipped: true
related: [README.md, ../features/installation-and-upgrades.md, install-onda.md, ../adr/0037-one-image-and-database-command.md]
tags: [upgrade, release, operator]
---

# Upgrade Onda

**Built.**

## Purpose

Move an installation to a newer release under the [upgrade rules](../features/installation-and-upgrades.md#upgrades).

## Prerequisites

- An installation set up as in [Install Onda](install-onda.md).
- A way to back up its Supabase database and storage.

## Flow

The operator does every step. Onda is unavailable between steps 4 and 6.

1. Read the "Upgrade notes" of every release between the running one and the new one, in the [changelog](../../CHANGELOG.md).
2. Back up the Supabase database and the storage files.
3. In `.env`, set `ONDA_VERSION` to the new release. Apply the settings changes that the notes list.
4. Fetch the new image and stop Onda:

   ```bash
   docker compose pull
   docker compose down
   ```

5. Bring the database to the new release:

   ```bash
   docker compose run --rm web node server/migrations/main.ts
   ```

6. Start Onda:

   ```bash
   docker compose up -d
   ```

7. Check the version report and sign in:

   ```bash
   curl -fsS https://<address>/api/health
   ```

## Result

The version report shows the new release and `"database":"match"`. Members find their lessons, progress and conversations as before.

## Failures

- The database command stops and names a file: fix the cause it prints and run it again, or go back.
- To go back: restore the backup, set `ONDA_VERSION` to the old release, then start Onda. There is no downgrade.
