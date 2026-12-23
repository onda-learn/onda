---
title: Installation and upgrades
type: feature
status: draft
created: 2026-12-23
updated: 2026-12-23
description: "What an organization runs to have its own Onda, what a release holds and what an upgrade keeps."
audience: [operator]
shipped: true
related: [README.md, account-access.md, ../workflows/install-onda.md, ../workflows/upgrade-onda.md, ../adr/0015-cloud-and-self-hosted.md, ../adr/0030-settings-in-environment.md, ../adr/0037-one-image-and-database-command.md]
tags: [installation, release, upgrade, operator]
---

# Installation and upgrades

Each organization runs its own Onda. Its operator installs it and decides when to move to a newer version.

**Built.**

## What an installation is

- One Supabase project, on Supabase Cloud or [self-hosted](../adr/0015-cloud-and-self-hosted.md).
- One Onda image, started twice: as the web app and as the worker.
- Settings in [environment variables](../adr/0030-settings-in-environment.md). They hold every difference between installations. [`.env.example`](../../.env.example) lists them.

The image is the same for every organization. The operator owns the servers, the domain, HTTPS, backups, sizing, SMTP and the Supabase upgrade.

## Releases

| Part | Rule |
| --- | --- |
| Version | `MAJOR.MINOR.PATCH`. Before 1.0 a minor release may hold a breaking change. A patch release never does. |
| Image | Published with the version as its tag. |
| Release notes | "Upgrade notes" lists every action the operator must take: a new or changed setting, a Supabase setting, a breaking change. |
| Supabase | The notes name the Supabase versions the release was tested with. |

## Upgrades

- The operator chooses when to upgrade. Onda never upgrades itself and sends nothing about an installation to the project.
- One command in the image brings the database to the image's version. Running it again changes nothing. It refuses a database that is newer than the image.
- An upgrade may skip versions. The database changes apply in order.
- An upgrade keeps members, lessons, learning records, conversations and files.
- There is no downgrade. To go back, the operator restores the backup taken before the upgrade.
- The web app and the worker run the same version. A running Onda reports its version and whether its database matches, at `/api/health`.
- Onda is unavailable for the minutes an upgrade takes.

[Install Onda](../workflows/install-onda.md) and [Upgrade Onda](../workflows/upgrade-onda.md) hold the steps.

## A modified Onda

The [licence](../../LICENSE.md) lets an organization change Onda for its own use. It then builds its own image and merges each new version itself. A setting needs no code change.
