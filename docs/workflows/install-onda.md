---
title: Install Onda
type: workflow
status: draft
created: 2026-12-23
updated: 2026-12-23
description: "How an operator sets up a new Onda for an organization, from an empty Supabase project to the first admin."
audience: [operator]
shipped: false
related: [README.md, ../features/installation-and-upgrades.md, ../features/account-access.md, upgrade-onda.md, invite-member.md, change-admin-access.md]
tags: [installation, operator]
---

# Install Onda

## Purpose

Give an organization its own [installation](../features/installation-and-upgrades.md) of one Onda release.

## Prerequisites

- A Supabase project, on Supabase Cloud or self-hosted, in a version the release notes name.
- A server that runs Docker, with a domain and HTTPS.
- An SMTP account for sign-in emails.
- A key for an AI provider, or a local model. Without one, Onda runs without Mây.

## Flow

1. The operator chooses a release and reads its notes.
2. The operator writes the settings: the Supabase address and keys, the public address of Onda, the sign-in method and the AI models.
3. The operator runs the database command of the image against the empty database.
4. The operator sets SMTP, the redirect addresses and the email templates in Supabase, and turns public signup off.
5. The operator starts the image twice: as the web app and as the worker.
6. The operator checks the version report.
7. The operator [invites](invite-member.md) the first member and [grants them admin rights](change-admin-access.md).

## Result

The first admin signs in on a phone and sees the home page. The version report shows the release and a matching database.

## Failures

- The database command stops: it names the change that failed. The operator fixes the cause and runs it again.
- The version report shows a database that does not match: run the database command of the same image.
- No email arrives: check SMTP and the redirect addresses in Supabase.
