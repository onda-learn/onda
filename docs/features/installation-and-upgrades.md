---
title: Installation and upgrades
type: feature
status: draft
created: 2026-12-23
updated: 2026-12-25
description: "What an organization runs to have its own Onda, what a release holds, what an upgrade keeps and the course a new installation can start with."
audience: [operator]
shipped: true
related: [README.md, account-access.md, ../operator-guide/install-onda.md, ../operator-guide/upgrade-onda.md, ../operator-guide/run-onda-on-vercel.md, ../adr/0015-cloud-and-self-hosted.md, ../adr/0021-agent-telemetry.md, ../adr/0030-settings-in-environment.md, ../adr/0037-one-image-and-database-command.md, ../adr/0039-starter-course.md]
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

Onda links to its website from sign-in and each member’s profile. If you customize the interface, follow the [attribution terms](../../LICENSE.md#attribution).

## Releases

| Part | Rule |
| --- | --- |
| Version | `MAJOR.MINOR.PATCH`. Before 1.0 a minor release may hold a breaking change. A patch release never does. |
| Image | Published with the version as its tag. |
| Command-line tool | Published with the same version. A member installs it to [connect an agent](agent-access.md#connecting-an-agent). |
| Release notes | "Upgrade notes" lists every action the operator must take: a new or changed setting, a Supabase setting, a breaking change. |
| Supabase | The notes name the Supabase versions the release was tested with. |

## Upgrades

- The operator chooses when to upgrade. Onda never upgrades itself and sends nothing about an installation to the project.
- One command in the image brings the database to the image's version. Running it again changes nothing. It refuses a database that is newer than the image.
- An upgrade may skip versions. The database changes apply in order.
- An upgrade keeps members, lessons, learning records, conversations and files.
- There is no downgrade. To go back, the operator restores the backup taken before the upgrade.
- The web app and the worker run the same version. A running Onda reports its version and whether its database matches.
- Onda is unavailable for the minutes an upgrade takes.

[Install Onda](../operator-guide/install-onda.md) and [Upgrade Onda](../operator-guide/upgrade-onda.md) hold the steps.

## Traces of agent work

The database records every step an agent takes: the model, tokens, times, errors and guardrail verdicts. An operator can also send these steps to their own tracing platform.

- Off by default. The operator turns it on with [two settings](../../CONTRIBUTING.md#export-agent-traces). Nothing goes to the project.
- By default a trace holds no member id, name or email, and no conversation text.
- One more setting adds the text: what learners and Mây wrote, Mây's memories and journal, and lesson text. Anyone who can read the platform can then read it. Tell members before you turn it on.
- With that setting, Onda still withholds the profile name. A name written in a message or a memory goes out with the text.
- Text from Mây that the guardrail refused is never sent.
- A slow or broken platform never delays or stops Mây. Steps it misses are not sent again.

[ADR-0021](../adr/0021-agent-telemetry.md) holds the reasons.

## The starter course

A new installation holds no lesson. The image carries one course to start with: "Getting to know Onda", and "Làm quen với Onda" in Vietnamese.

- The operator loads it with [one command](../operator-guide/install-onda.md), in English, in Vietnamese or in both. With no choice, it loads the installation's default language.
- Each course has three lectures and eleven published lessons. A lesson has a video, its transcript, captions in the other language, a quiz and flashcards. Each video and quiz has a title and a short description.
- The videos are links to YouTube. A learner whose network blocks YouTube cannot play them.
- The lessons are published by the admin who has been a member longest. With no admin, the command loads nothing.
- The course is published and for everyone, so every member of the organization can learn it.
- Running the command again changes nothing. It skips a course whose title is already there, also when its owner has unpublished it.
- An upgrade does not change a loaded course. An admin can remove its lessons like any other lesson.

[ADR-0039](../adr/0039-starter-course.md) holds the reasons.

## Featured starter courses

The loader [features](courses.md#featured-courses) each new starter course. Both use the islands theme. The Vietnamese course shows the palm beach and the English course shows the waterfall island.

## A modified Onda

The [licence](../../LICENSE.md) lets an organization change Onda for its own use. It then builds its own image and merges each new version itself. A setting needs no code change.

## Planned: Onda on Vercel

An organization without a server can [run Onda on Vercel](../operator-guide/run-onda-on-vercel.md) with Supabase Cloud. The web app and the worker still run the same release.
