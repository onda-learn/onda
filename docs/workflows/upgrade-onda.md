---
title: Upgrade Onda
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-23
description: "How an operator moves a running Onda to a newer release and keeps its data."
audience: [operator]
shipped: false
related: [README.md, ../features/installation-and-upgrades.md, install-onda.md]
tags: [upgrade, release, operator]
---

# Upgrade Onda

## Purpose

Move an installation to a newer release under the [upgrade rules](../features/installation-and-upgrades.md#planned-upgrades).

## Prerequisites

A running installation, and a way to back up its database and files.

## Flow

1. The operator reads the "Upgrade notes" of every release between the running version and the new one.
2. The operator backs up the database and the files.
3. The operator applies the settings changes the notes list.
4. The operator stops the worker.
5. The operator runs the database command of the new image.
6. The operator starts the web app and the worker from the new image.
7. The operator checks the version report and signs in.

## Result

The version report shows the new release and a matching database. Members find their lessons, progress and conversations as before.

## Failures

- The database command stops: it names the change that failed. The old web app still runs. The operator fixes the cause and runs the command again, or restores the backup.
- The new version misbehaves: restore the backup and start the old image. There is no downgrade.
