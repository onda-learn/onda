---
title: "ADR-0037: Ship one image, and one command that upgrades its database"
type: adr
id: ADR-0037
template: decision-record
version: 1.0.1
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-23
updated: 2026-12-23
related: [README.md, 0001-nextjs-and-supabase.md, 0011-database-clients.md, 0015-cloud-and-self-hosted.md, 0030-settings-in-environment.md, ../features/installation-and-upgrades.md]
tags: [deployment, release, migrations, settings, docker]
---

# ADR-0037: Ship one image, and one command that upgrades its database

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-23.

It settles the point that [ADR-0015](0015-cloud-and-self-hosted.md) left open: the command that applies migrations.

## Context

Each organization runs its own installation and [upgrades it](../features/installation-and-upgrades.md) when it chooses.

- Next.js copies every `NEXT_PUBLIC_` variable into the code at build time. An image built that way serves one Supabase project only.
- The browser needs the Supabase address and the publishable key, for realtime and uploads.
- Supabase documents its migration push for Cloud projects. A self-hosted database has no documented path.
- The Supabase CLI records applied migrations in `supabase_migrations.schema_migrations`.

## Decision drivers

1. An operator must pull an image, never build one.
2. One upgrade path must serve Supabase Cloud and a self-hosted stack.
3. The image must gain no large tool for a task that takes a few lines.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Settings read at start, and a small migration command in the image** | One image for everyone. Same command on both targets. No new dependency. | Onda owns about fifty lines that the CLI also has |
| Each operator builds the image | No runtime plumbing | Needs the source, Node and build time on every upgrade |
| Ship the Supabase CLI in the image | The CLI's own behavior | A large binary. Its push is documented for Cloud only. |
| Apply migrations when the web app starts | No step to forget | Two containers race. A failed change takes the app down. The web app would hold the database password. |

## Decision

We will publish one image and give it a command that brings a database to its version.

### Settings

1. No variable that differs between installations is named `NEXT_PUBLIC_`. The Supabase address and the publishable key are `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, read at start by one server module ([ADR-0030](0030-settings-in-environment.md)).
2. The server passes these two values to the browser with the page. They are public by design: RLS protects the data.
3. The image is built with no value of an installation.

### Database command

4. The image holds the migration files and one command that applies them.
5. The command connects with the direct Postgres address, as the database owner. Only the operator runs it. The web app never does.
6. It applies each pending file in name order, one transaction for each file, and records it in `supabase_migrations.schema_migrations`. The Supabase CLI reads the same table, so both tools agree on what is applied.
7. It holds a Postgres advisory lock while it runs. A second run waits.
8. It stops at the first failure and names the file. Earlier files stay applied.
9. It refuses a database that records a migration the image does not hold. That database is newer than the image.
10. A migration that shipped in a release never changes. A check in CI compares each released file with its tag.

### Version report

11. One route reports the version of the running image and whether the database's newest migration is the image's newest. It reads the migration table through a function that only the service role may call. It reports nothing else.

## Consequences

### Easier

- An upgrade is a new image tag and one command.
- A developer's local stack and an installation record migrations the same way.

### Harder

- A migration must run inside a transaction. A statement that cannot needs a decision of its own.
- A page cannot be built ahead with the Supabase address in it.
- The operator must run the command before starting a new version. The version report shows a miss.

## Confirmation

- A test builds the image with no Supabase value, starts it against a stack and signs in.
- A test applies every migration to an empty Supabase database with the command, and the integration suite passes on it.
- A test runs the command twice. The second run applies nothing.
- A test adds one record the image does not hold. The command refuses.
- A check fails when a migration file differs from the same file at the newest release tag.

## Links

- [ADR-0015: Supabase Cloud and self-hosted](0015-cloud-and-self-hosted.md)
- [ADR-0030: settings in environment variables](0030-settings-in-environment.md)
- [Next.js: environment variables](https://nextjs.org/docs/app/guides/environment-variables)
