---
title: Onda V1 architecture spine
template: arch-spine
label: Architecture Spine
version: 1.2.0
status: final
created: 2026-12-21
updated: 2026-12-28
sources:
  - ../initiative-onda-v1.md
  - ../prd-onda-v1/prd-onda-v1.md
  - ../ux-quick-onda/ux-quick-onda.md
  - ../ux-quick-onda/EXPERIENCE.md
  - ../../../docs/adr/README.md
  - ../../../docs/adr/0001-nextjs-and-supabase.md
  - ../../../docs/adr/0002-access-and-realtime.md
  - ../../../docs/adr/0003-file-storage.md
  - ../../../docs/adr/0004-agent-runtime.md
  - ../../../docs/adr/0005-language-and-time.md
  - ../../../docs/adr/0006-agent-runs.md
  - ../../../docs/adr/0007-document-ingestion.md
  - ../../../docs/adr/0008-model-classes.md
  - ../../../docs/adr/0009-agent-workspace.md
  - ../../../docs/features/README.md
  - ../../../docs/workflows/README.md
  - ../../../docs/data-models/README.md
  - ../../../AGENTS.md
---

# Onda V1 architecture spine

**Approved by the maintainer on 2026-12-21.** This spine binds the four v0.1 epics: account access (E08), lesson creation (E02), publication (E03) and learning (E01). Later epics stay stubbed.

The closing [assumptions](#assumptions) list the defaults the maintainer has not confirmed. Technical facts were checked on 2026-12-21. Unchecked facts say so.

Several rules come from the maintainer's production experience with the same stack. Their `Why` lines say "proven in production".

## Table of Contents

[Context](#context-and-inherited-invariants) · [Coupling radar](#coupling-radar) · [Paradigm and boundaries](#design-paradigm-and-boundaries) · [AI boundaries](#ai-and-probabilistic-boundaries) · [Decisions AD-1 to AD-13](#invariants-and-decisions) · [Conventions](#consistency-conventions) · [Stack](#stack) · [Structure and operations](#structural-seed-and-operations) · [Contract index](#contract-index) · [Capability map](#capability-map) · [Deferred](#explicitly-deferred-decisions) · [Assumptions](#assumptions)

## Context and inherited invariants

The [PRD](../prd-onda-v1/prd-onda-v1.md) approves the [v0.1 scope](../prd-onda-v1/prd-onda-v1.md#scope-and-non-goals). The [lesson experience](../ux-quick-onda/EXPERIENCE.md) sets learner behavior.

The PRD sets no OKR bound on the architecture. Each decision below is checked against the PRD invariants and the nine [v0.1 release checks](../prd-onda-v1/prd-onda-v1.md#v01-release-checks) instead.

| PRD invariant | Applies in v0.1 | Enforced by |
| --- | --- | --- |
| Voluntary learning (INV-1) | Yes | No schedule, deadline or overdue state exists in any record |
| Independent access (INV-2) | Yes | AD-2: one audience of active members |
| Publication authority (INV-4) | Yes | AD-2, AD-6 |
| Visible audience (INV-6) | Yes | AD-7 |
| Answer scoring (INV-8) | Yes | AD-5 |
| INV-3, INV-5, INV-7, INV-9, INV-10 | No | Later epics |

The accepted [ADRs](../../../docs/adr/README.md) bind this spine. No decision below overrides one.

| ADR | Binding rule | v0.1 state |
| --- | --- | --- |
| [ADR-0001](../../../docs/adr/0001-nextjs-and-supabase.md) | Next.js and Supabase. RLS decides reads. No tenant identifier. | On. The worker, Broadcast and lesson search arrived with E04. |
| [ADR-0002](../../../docs/adr/0002-access-and-realtime.md) | Fixed roles. Policies filter by set. | Roles on. Channels and groups off. |
| [ADR-0003](../../../docs/adr/0003-file-storage.md) | Private buckets. The server signs each URL. | On, except the cleanup job (AD-1) |
| [ADR-0005](../../../docs/adr/0005-language-and-time.md) | Message files from the first screen. UTC storage. | On. Time zone unused. |
| ADR-0004, 0006, 0007, 0008, 0009 | Agent runtime, runs, ingestion, model classes, workspace | Built for Mây (E04): runtime, runs, model classes, lesson search. Not built: `approve` tools, document ingestion, workspace. |

Each decision that carries a trade-off has a record in [`docs/adr/`](../../../docs/adr/README.md).

| ADR | From |
| --- | --- |
| [ADR-0010](../../../docs/adr/0010-member-rights.md) — Read member rights from Postgres on every check | AD-2, AD-7 |
| [ADR-0011](../../../docs/adr/0011-database-clients.md) — Give each database client one job | AD-3, AD-4, AD-5 |
| [ADR-0012](../../../docs/adr/0012-lesson-version-and-lock.md) — Version the lesson as one aggregate and lock it on publication | AD-6 |
| [ADR-0013](../../../docs/adr/0013-video-playback.md) — Play video through one component and a source allow-list | AD-9 |
| [ADR-0014](../../../docs/adr/0014-no-worker-in-v0-1.md) — Ship v0.1 without the worker | AD-1 |
| [ADR-0015](../../../docs/adr/0015-cloud-and-self-hosted.md) — Support Supabase Cloud and self-hosted Supabase equally | AD-13, AD-8 |
| [ADR-0016](../../../docs/adr/0016-json-for-kind-content.md) — Store kind-specific content as JSON beside relational keys | AD-5, AD-6 |
| [ADR-0017](../../../docs/adr/0017-soft-delete.md) — Remove members, lessons and files by soft delete | AD-2, AD-6, AD-8 |
| [ADR-0018](../../../docs/adr/0018-integration-tests.md) — Test access rules with integration tests on a real database | AD-11 |
| [ADR-0027](../../../docs/adr/0027-companion-memory.md) — Keep a companion's memory as single memories and a daily journal, tidied by a job | After v0.1 |
| [ADR-0028](../../../docs/adr/0028-job-queue.md) — Queue jobs in Postgres with pg-boss, and let the worker create the queues | AD-1, AD-13 |
| [ADR-0029](../../../docs/adr/0029-worker-database-access.md) — Give the worker its own database connection, and run member work under the member's identity | AD-3, AD-4 |
| [ADR-0030](../../../docs/adr/0030-settings-in-environment.md) — Hold installation settings in environment variables | AD-12 |
| [ADR-0031](../../../docs/adr/0031-lesson-passage-search.md) — Search lesson text as indexed passages | After v0.1 |
| [ADR-0032](../../../docs/adr/0032-service-client-steps.md) — Let the service client read removed lessons for rewards and store review ratings | AD-3 |
| [ADR-0033](../../../docs/adr/0033-agent-started-runs.md) — Let an agent start a run that no member message began | After v0.1 |
| [ADR-0034](../../../docs/adr/0034-model-calls-without-a-run.md) — Record a model call that has no run against its member | After v0.1 |

## Coupling radar

Cross-epic signals from the PRD's saved notes and the UX states:

| Signal | Epics | Settled by |
| --- | --- | --- |
| Revocation must take effect in an open session (release check 9) | E08 → all | AD-2 |
| The quiz that E02 writes is the quiz that E01 scores | E02, E01 | AD-5 |
| An editor left open must not change a published lesson (release check 8) | E02, E03 | AD-6 |
| Reordering must keep each quiz intact (release check 4) | E02, E01 | AD-6 |
| Private upload playback needs a draft check and a published check | E02, E03, E01 | AD-8 |
| A video end opens the next quiz on pilot phones | E02, E01 | AD-9 |
| A retry must not create a second attempt | E01 | AD-5 |

## Design paradigm and boundaries

Onda v0.1 is a modular monolith: one Next.js application over one Supabase project. Postgres owns the access rules. The server owns the business rules. The browser owns presentation only.

```mermaid
flowchart LR
  B[Browser] -->|pages and Server Actions| N[Next.js server]
  B -->|signed upload and playback URLs| ST[(Supabase Storage)]
  B -->|embedded player| V[YouTube, Vimeo, MP4 or HLS host]
  N -->|member client: RLS applies| DB[(Postgres)]
  N -->|service client: sign, score, record| DB
  N --> AU[Supabase Auth]
  N -->|sign URLs| ST
  O[Operator] -->|Studio| AU
  O -->|Studio| DB
```

Code depends in one direction:

```mermaid
flowchart TD
  app[app/ routes] --> features[features/ one folder per area]
  features --> server[server/ access, clients, result]
  server --> member[member client]
  server --> privileged[privileged/ service client]
  member --> pg[(Postgres + RLS)]
  privileged --> pg
```

| Boundary | Owner | Rule |
| --- | --- | --- |
| Identity, sessions, email links | Supabase Auth | Onda stores no password and sends no email itself. |
| Member rights | Postgres | AD-2 |
| Lesson content | E02 writes drafts. E03 publishes. E01 reads published lessons. | AD-6 |
| Answer keys | E02 writes. Only the scoring path reads them for a learner. | AD-5 |
| Learning records | E01 | AD-7 |
| Files | E02 | AD-8 |

**Telemetry.** The server writes structured logs to stdout. Logs carry no email address, lesson text or answer text.

| OKR | Hook |
| --- | --- |
| Voluntary return (OKR-1) | One SQL function returns counts only: members with attempts on one day, and on two or more days. The maintainer approved this use. |
| Time to share (OKR-3) | The stopwatch the PRD prescribes |
| First lesson (OKR-5), self-service operation (OKR-6), independent application (OKR-4) | Manual, as the PRD prescribes |
| Trust (OKR-7) | The integration band and `pnpm eval` |

## AI and probabilistic boundaries

v0.1 contains no probabilistic component. It runs with no AI provider configured, and no v0.1 module imports an AI SDK.

ADR-0004, ADR-0006, ADR-0007 and ADR-0008 already fix the later boundaries: tools act as the member, plain code checks results, and approval gates guard side effects. Eval gates and spend caps wait for companion practice (E04).

AD-3 keeps the service client out of every future agent tool.

## Invariants and decisions

### AD-1 — Two runtime parts in v0.1

- **Binds:** all
- **Prevents:** An epic adding a queue, a channel or a worker job that the pilot cannot host.
- **Rule:** v0.1 deploys the Next.js application and one Supabase project. No worker, pg-boss, Realtime channel, pgvector index or AI call ships.
- **Rule:** A file is linked when an activity or a source references its row, so the cleanup job of ADR-0003 can run when the worker ships.
- **Why:** No v0.1 feature needs a long job. Unlinked uploads stay in storage until then.
- **Since v0.1:** The companion (E04) and its memory (E10) added the worker, the job queue, one Realtime channel, vector search and AI calls. [ADR-0014](../../../docs/adr/0014-no-worker-in-v0-1.md) is deprecated. ADR-0027 to ADR-0034 record what they added.

### AD-2 — Postgres reads member rights on every check

- **Binds:** all
- **Prevents:** Rights cached in a token. A suspended member or a revoked admin would keep access until the token expires.
- **Rule:** A `members` row, keyed by the Auth user id, holds the member status and the admin flag. The operator edits both in Studio.
- **Rule:** Suspension sets the member status. Onda does not depend on the Supabase Auth ban.
- **Rule:** A migration creates the trigger that adds a `members` row for each new Auth user. A test covers the trigger.
- **Rule:** A member is active when the status is `active` and the row is not deleted.
- **Rule:** Two helper functions answer "is the caller active" and "is the caller an admin". Each reads current rows, never a token claim.
- **Rule:** Every RLS policy on an Onda table calls the active check through `(select …)`. Every draft policy also calls the admin check.
- **Rule:** A helper call in a policy takes no column of the row. A policy on a child row looks up its parent by id with `exists` (ADR-0052).
- **Rule:** The sign-in action signs out a member who is not active.
- **Rule:** All active members form the one audience. They read every published lesson.
- **Why:** PostgREST accepts a token until it expires, by default for one hour, even after an Auth ban. Only a database check meets release check 9.
- **Why:** Proven in production: a live status lookup ends access at the next request. A helper that takes a row column runs once per row.

### AD-3 — Each database client has one job

- **Binds:** all
- **Prevents:** One epic querying from the browser, a second using the service role for reads, and a third opening its own Postgres connection.
- **Rule:** The member client carries the member's session. The server uses it for every read and every draft write, so RLS applies.
- **Rule:** The service client performs four steps only: sign a storage URL, keep the file row of that object, score an answer, and write a learning record.
- **Rule:** Before each service-client step, the server reads the governing row through the member client. A missing row ends the request.
- **Rule:** The member id for a service-client write comes from the verified session, never from request data.
- **Rule:** Only `server/privileged/` imports the service client. A lint rule enforces the import boundary.
- **Rule:** The browser calls Supabase for signed uploads and playback only. The browser sends no table query.
- **Rule:** RLS still treats every table as reachable by a direct request with a member token.
- **Why:** This is the pattern of ADR-0003, applied to scoring as well. Rights stay in SQL, and privileged code stays in one folder.
- **Why:** Proven in production: without a lint rule, service-client use spreads to new call sites.

### AD-4 — One Postgres function per atomic write

- **Binds:** E02, E03, E01
- **Prevents:** A multi-row change that half succeeds, because the Supabase client offers no transaction.
- **Rule:** A write that changes several rows together runs in one Postgres function. The function runs with the caller's rights unless AD-3 names the step.
- **Rule:** A write that touches one row uses the client directly.
- **Rule:** A function that runs with its owner's rights checks the caller's rights in its own body.
- **Rule:** A refusal raises a custom SQLSTATE. One server module maps each SQLSTATE to an action error code.
- **Rule:** Application code opens no direct Postgres connection in v0.1. That path waits for agent tools (ADR-0004).
- **Why:** Proven in production: a function that trusts membership alone, or a value the caller sent, needed a later hardening migration.

### AD-5 — Answer keys stay in admin-only rows, and the server scores

- **Binds:** E02, E01
- **Prevents:** A learner reading the correct answer from the question data. A retry storing two attempts.
- **Rule:** Correct answers and feedback live in rows that only admins can read. Question and choice text live in rows that learners can read.
- **Rule:** Kind-specific content is JSON beside relational keys ([ADR-0016](../../../docs/adr/0016-json-for-kind-content.md)).
- **Rule:** The scoring action checks lesson access, reads the key, stores the attempt and returns the result.
- **Rule:** The response carries feedback for the submitted choice only.
- **Rule:** The browser creates one attempt id per submission. The server stores an attempt once per id and returns the stored result on a repeat.
- **Rule:** Members hold no insert, update or delete right on attempts or progress.
- **Rule:** The server stores an attempt or progress only for a published lesson. A preview stores nothing.
- **Why:** Meets answer scoring (INV-8), release check 3 and the "retry without another attempt" state in the UX.

### AD-6 — The lesson is one aggregate with one version and a one-way lock

- **Binds:** E02, E03, E01
- **Prevents:** A stale editor overwriting a newer draft or a published lesson. A reorder losing quiz content.
- **Rule:** A lesson owns its activities, questions, keys and sources. Onda changes them only through the lesson.
- **Rule:** Each lesson carries one version number. Every draft save sends the version it read and raises it by one.
- **Rule:** A save with an old version changes nothing and returns `conflict`.
- **Rule:** Status moves from `draft` to `published` once. No path moves it back.
- **Rule:** Deleting a lesson sets the soft-delete trio only.
- **Rule:** RLS permits changes to a lesson and its parts only while the lesson is a draft and the caller is its author.
- **Rule:** A shared or published lesson changes only when an update, a draft that names it, is applied ([ADR-0050](../../../docs/adr/0050-lesson-updates.md)).
- **Rule:** The server validates the publication rules. The publish write carries the version that the server validated.
- **Rule:** Each activity and each question keeps a stable id. A reorder changes positions only.
- **Why:** Meets release checks 4 and 8 and publication authority (INV-4). ADR-0009 needs the same version rule for agent edits later.

### AD-7 — Only the owner reads learning records

- **Binds:** E01, all later epics
- **Prevents:** An admin screen, a report or a later feature exposing one learner's attempts.
- **Rule:** RLS lets a member read their own attempts and progress. No policy grants an admin more.
- **Rule:** The service client never returns one member's learning records to another member.
- **Rule:** Pilot measurement reads counts only, through the telemetry function.
- **Why:** Meets visible audience (INV-6) and release check 7. The operator keeps database access. The privacy notice says so.

### AD-8 — Files follow the lesson they belong to

- **Binds:** E02, E03, E01
- **Prevents:** A playback link for a draft file reaching a member. A second access rule in storage policies.
- **Rule:** One `files` row records each object, its owner, type, size and status. Buckets carry no storage policy.
- **Rule:** A migration creates each private bucket, so Cloud and self-hosted installations match.
- **Rule:** Only `server/privileged/storage.ts` calls the Storage API. An S3 adapter would replace that one module.
- **Rule:** The server checks a file type by extension and MIME type together. It rejects SVG.
- **Rule:** One environment variable sets the upload size limit. The default is 50 MB.
- **Rule:** For an upload, the server checks the admin right, type and size. It then issues a signed upload token.
- **Rule:** The browser sends the file with the resumable protocol and that token.
- **Rule:** The server links a file to a lesson after it finds the object and checks type and size again.
- **Rule:** For playback, the server reads the video activity through the member client. It then signs a URL that lasts one hour.
- **Rule:** The player requests a new URL after a playback error.
- **Rule:** No signing path serves lesson sources to a non-admin.
- **Why:** Proven in production: server signing after a row check, upload first and link second, with no storage policy.

### AD-9 — One video component and one source allow-list

- **Binds:** E02, E01
- **Prevents:** The preview accepting a source that the learner player rejects. Two definitions of "the video ended".
- **Rule:** A Video activity holds either an external HTTPS URL or one uploaded file.
- **Rule:** One server function classifies a URL: YouTube, Vimeo, direct MP4 or on-demand HLS. It rejects every other input.
- **Rule:** The server never fetches the URL.
- **Rule:** One client component plays every source, in preview and in lessons. It reports `ready`, the playback time, `ended` and `error` only ([ADR-0038](../../../docs/adr/0038-video-captions.md)).
- **Rule:** The browser reports a finished video. The server records it as progress, never as a score.
- **Rule:** The manual quiz action stays visible on every video. No flow depends on `ended` alone.
- **Rule:** The Content Security Policy lists the frame hosts of the allow-list. A new provider changes the classifier and the policy together.
- **Why:** `ended` comes from each provider's own player. Pilot phones must confirm it (PRD OQ-3).

### AD-10 — Server Actions return one result shape

- **Binds:** all
- **Prevents:** Each epic inventing its own error format, so shared states such as "access lost" behave differently.
- **Rule:** Every mutation is a Server Action. Route handlers exist only where a URL must answer, such as the email-link callback.
- **Rule:** Each action checks the session and validates input with a schema.
- **Rule:** Each action returns `{ success: true, data }` or `{ success: false, error }`, where `error` is a code.
- **Rule:** One registry file lists every code. It starts with `unauthenticated`, `forbidden`, `not_found`, `conflict`, `invalid` and `unavailable`.
- **Rule:** An action never throws for an expected failure.
- **Rule:** A token that fails verification means signed out. An Auth outage means `unavailable` and never signs the member out.
- **Why:** Proven in production: one result type and one code registry. Treating a bad token as an outage trapped members on an error page.
- **Rule:** A lost connection keeps the learner's input on screen. The retry repeats the same request.

### AD-11 — SQL migrations, with a test for every policy

- **Binds:** all
- **Prevents:** A table without RLS. A policy that only a screen test covers.
- **Rule:** The schema changes only through SQL migration files run by the Supabase CLI. No ORM manages the schema.
- **Rule:** A migration on `main` never changes. A new migration corrects it.
- **Rule:** A migration enables and forces RLS on every table it creates, and states each grant. The `anon` role holds no right on any Onda table.
- **Rule:** Each policy ships with an integration test in the same pull request. The test runs in Vitest against the local Supabase stack.
- **Rule:** The test acts as an admin, a member, another member, a suspended member, a removed member and a signed-out caller.
- **Rule:** Unit tests cover logic. Integration tests cover access and database rules. Browser tests cover the happy path of each release check only.
- **Rule:** The data-model page under `docs/data-models/` changes in that pull request too.
- **Why:** Proven in production: one test runner covers RLS on a real database. Browser tests for denials were slow and unstable.

### AD-12 — Language comes from the member, never from the URL

- **Binds:** all
- **Prevents:** A hard-coded string, or a locale segment in a route that ADR-0005 forbids.
- **Rule:** Every interface string comes from a message file through next-intl, without locale routing.
- **Rule:** The locale resolves in this order: the member's saved choice, the visitor's choice kept in a cookie (ADR-0048), the browser language, the installation default.
- **Rule:** The first release ships Vietnamese and English.
- **Rule:** CI fails when a message file lacks a key.

### AD-13 — Cloud and self-hosted Supabase are equal targets

- **Binds:** all
- **Prevents:** A feature that works on one hosting choice only.
- **Rule:** Onda uses only the Supabase features that the self-hosted Docker Compose stack ships.
- **Rule:** Migrations create every database object that Onda needs, including buckets and the Auth user trigger.
- **Rule:** No step of a feature depends on the Supabase dashboard, the Management API or a Cloud-only add-on.
- **Rule:** Environment variables hold every installation difference.
- **Rule:** A release passes its release checks on a Cloud project and on a self-hosted stack.
- **Rule:** Infrastructure upgrades belong to the operator. Onda states the Supabase versions it was tested with.
- **Why:** The maintainer requires both targets. ADR-0001 already requires the same migrations on both.

## Consistency conventions

| Concern | Convention |
| --- | --- |
| Schemas | Tables in `public`. Helper functions in `private`, which the API does not expose. |
| Database functions | `set search_path = ''`. Revoke execute from `public`, then grant by role. |
| SQL names | `snake_case`, plural tables, `id` as `uuid`, `created_at` and `updated_at` as `timestamptz` in UTC |
| Database types | Generated by the Supabase CLI. Server code uses the generated row types unchanged. |
| TypeScript | Strict mode. Files in `kebab-case`. No default exports outside the files that Next.js requires. |
| Feature folders | `features/<area>/` holds the components, actions and queries of one area. An area imports another area's public file only. |
| Server-only code | Every file under `server/` and every action file starts with `import 'server-only'` or `'use server'`. |
| Session check | The proxy file refreshes the session. Server code calls `getClaims()` and never trusts `getSession()`. |
| Signing keys | The installation uses asymmetric JWT signing keys, so the claim check runs locally. |
| Input validation | One Zod schema per action, shared with its form |
| Secrets | Environment variables only. The service key and the database password never reach a `NEXT_PUBLIC_` name. |
| Dates and numbers | Browser `Intl`, per ADR-0005 |
| Accessibility | Touch targets of 44 CSS pixels or more. Visible focus. Feedback announced to assistive technology. |
| Dependencies | The pull request that adds a package states its license. GPL and AGPL packages fail review. |

## Stack

Versions are the latest stable releases on npm on 2026-12-21. Every license is MIT unless noted.

| Name | Version | Note |
| --- | --- | --- |
| Node.js | 24 | Proven in production with this stack. 26 is the current LTS. |
| Next.js | 16.5 | App Router. `proxy.ts` replaces `middleware.ts`. `output: 'standalone'` for Docker. |
| React | 19.3 | |
| TypeScript | 5.9 | Apache-2.0. Proven in production with Next.js 16.5. Version 7.1 is the latest and is untested here. |
| @supabase/supabase-js | 2.120 | |
| @supabase/ssr | 0.12 | Still 0.x. Pin the exact version. |
| Supabase CLI | 3.7 | Local stack, migrations and type generation |
| Postgres | 17 | Self-hosted default. Cloud default not confirmed. |
| next-intl | 4.17 | |
| react-player | 3.4 | Pulls in hls.js (Apache-2.0). Version 3 is a rewrite. |
| tus-js-client | 4.3 | Resumable uploads |
| Zod | 4.6 | |
| Implementation rules | — | [`docs/development-guide/implementation-rules.md`](../../../docs/development-guide/implementation-rules.md) binds all code. |
| Tailwind CSS | 4.3 | Components are built on shadcn/ui ([ADR-0020](../../../docs/adr/0020-shadcn-ui-components.md)). |
| Vitest | 5.1 | Unit and integration tests |
| Playwright | 1.66 | Apache-2.0. Browser tests at a phone viewport. |
| pg-boss | 12.43 | Job queue of the worker |

## Structural seed and operations

### Directory scaffold

```text
app/                  routes
features/
  access/             sign-in, email links, password (E08)
  authoring/          lesson form, video input, sources (E02)
  publication/        preview, publish (E03)
  learning/           player, quiz, progress, review (E01)
server/
  supabase/           member client
  privileged/         service client: storage.ts, scoring, learning records
app/studio/           dev-only whole-screen mocks with fixtures
  auth/               active-member.ts, verified-session.ts
  result.ts           the action result shape and the error code registry
messages/             en.json, vi.json
supabase/             config.jsonc, migrations/, seed
__integration_tests__/  Vitest against the local stack, beside the code they test
tests/e2e/            Playwright, one file per release check
```

One Next.js project sits at the repository root. The worker will share it later, as ADR-0001 requires.

### Core entities

Names and relationships only. The [`public` schema page](../../../docs/data-models/public/README.md) holds the tables. The [model map](model-map-onda-v1.md) names the models of later releases.

```mermaid
erDiagram
  MEMBER ||--o{ LESSON : creates
  LESSON ||--|{ ACTIVITY : orders
  ACTIVITY ||--o{ QUESTION : "quiz holds"
  QUESTION ||--|| ANSWER_KEY : "admin-only"
  ACTIVITY }o--o| FILE : "video plays"
  LESSON ||--o{ LESSON_SOURCE : "admin-only"
  LESSON_SOURCE }o--o| FILE : stores
  MEMBER ||--o{ ATTEMPT : owns
  ATTEMPT }o--|| QUESTION : answers
  MEMBER ||--o{ ACTIVITY_PROGRESS : owns
  ACTIVITY_PROGRESS }o--|| ACTIVITY : tracks
```

### Deployment and environments

| Environment | Parts |
| --- | --- |
| Local | `supabase start` and `next dev` |
| CI | The local Supabase stack, migrations, unit tests, integration tests and Playwright on a production build |
| Release check: Cloud | One Onda container and one Supabase Cloud project |
| Release check: self-hosted | One Onda container and the Supabase Docker Compose stack |

One Docker image runs Onda. Environment variables configure it. AD-13 makes both hosting choices release targets.

Supabase documents migration pushes for Cloud only. The first release must prove the self-hosted path.

Self-hosted Storage can keep its objects in S3 with no change to Onda.

### Operational envelope

| Concern | v0.1 position |
| --- | --- |
| Load | One organization, tens of members. No cache and no scaling work. |
| Backups | The operator's duty. Database backups do not include storage objects. |
| Cost | No metered AI. Storage and egress grow with uploaded video. The upload size limit is the only cap. |
| Upload limit | Set per installation (AD-8). Supabase Free and self-hosted Storage default to 50 MB. A higher limit needs the operator to raise both. |
| Infrastructure | Sizing, upgrades and the storage backend belong to the operator (AD-13). |
| Token lifetime | Supabase default of one hour. AD-2 does not depend on it. |
| Operator setup | Disable public signup. Configure SMTP, redirect URLs and email templates. Grant the first admin. The setup guide ships with the first code. |

### Pre-ship gates

| Gate | Proves |
| --- | --- |
| Lint, type check, message-key check | AD-3 import boundary, AD-12 |
| Integration suite | AD-2, AD-5, AD-6, AD-7 for every role, and every denial in the release checks |
| Playwright, one test per release check | The happy path of release checks 1 to 9 at a phone viewport |
| Manual pass on pilot phones | Playback and the video-to-quiz transition for each source (PRD OQ-3) |
| Manual pass on Cloud and on self-hosted | Migrations install. Invite, recovery, suspension and the admin flag edit work in Studio. Self-hosted support for invite and row edits is unverified. |

## Contract index

The table pages and migrations exist.

| Contract | Status | Owning epic | Canonical path |
| --- | --- | --- | --- |
| Member rights | Built | E08 | [`members`](../../../docs/data-models/public/members.md) |
| Lesson and its parts | Built | E02, E03 | [`lessons`](../../../docs/data-models/public/lessons.md), [`lesson_activities`](../../../docs/data-models/public/lesson-activities.md), [`quiz_questions`](../../../docs/data-models/public/quiz-questions.md) |
| Answer key, attempt and progress | Built | E02, E01 | [`quiz_question_keys`](../../../docs/data-models/public/quiz-question-keys.md), [`question_attempts`](../../../docs/data-models/public/question-attempts.md), [`activity_progress`](../../../docs/data-models/public/activity-progress.md) |
| File row and sources | Built | E02 | [`files`](../../../docs/data-models/public/files.md), [`lesson_sources`](../../../docs/data-models/public/lesson-sources.md) |
| Action result shape | Built | E08, as the first epic built | `server/result.ts` |

## Capability map

| Epic | Capability | Location | Governing decisions |
| --- | --- | --- | --- |
| E08 | Account access (CAP-9) | `features/access`, `server/auth/`, `private` helpers | AD-2, AD-3, AD-10, AD-11, AD-12, AD-13 |
| E02 | Lesson creation (CAP-2) | `features/authoring`, `server/privileged` signing | AD-4, AD-5, AD-6, AD-8, AD-9 |
| E03 | Controlled publication (CAP-3) | `features/publication` | AD-2, AD-6 |
| E01 | Independent learning (CAP-1) | `features/learning`, `server/privileged` scoring | AD-3, AD-5, AD-7, AD-8, AD-9 |
| E04 to E07 | Stubbed | None | Inherit AD-2, AD-3 and AD-7 |

Build order: E08, then E02, E03 and E01.

## Explicitly deferred decisions

| Deferred | Owner | Revisit when |
| --- | --- | --- |
| Which Postgres functions exist and their arguments | Each epic's technical design | Per epic |
| Unlinked file cleanup | The worker | The worker ships, or storage use troubles the pilot |
| Worker, queue, Realtime, ingestion, agent runtime | E04 and later | Companion practice is planned |
| Groups and audiences beyond one | A later access epic | A second audience is needed |
| Service worker and offline use | E01 follow-up | Pilot learners report connection loss |
| Organization settings table for default language and time zone | E06 | Streaks need a day boundary. Until then, environment variables hold them: `ONDA_DEFAULT_LOCALE` and `ONDA_TIME_ZONE`. |
| Transcoding and adaptive streaming | ADR-0003 | Uploaded files fail on pilot phones |
| A direct S3 adapter | E02 follow-up | An installation cannot use Supabase Storage |
| Rate limits on sign-in and answers | Before a public installation | The pilot leaves a trusted group |
| Component library and design tokens | UX design | The admin form design starts |
| Health checks and error tracking | Operations guide | The first deployment |

## Assumptions

The maintainer settled these points on 2026-12-21:

- Onda supports Supabase Cloud and self-hosted Supabase (AD-13). Infrastructure upgrades are outside the project.
- S3 support may follow if an installation needs it (AD-8).
- The privacy notice states that the installation operator has database access. The pilot measures voluntary return from counts only.
- The first release ships Vietnamese and English.
- Tables live in `public`, and helper functions live in `private`.
- v0.1 ships without the worker. Abandoned uploads stay in storage until the worker ships.

Two defaults remain unconfirmed:

| Default | Section | Revisit when |
| --- | --- | --- |
| A signed playback URL lasts one hour. | AD-8 | The first pilot video runs longer, or a link leaks |
| Tailwind CSS styles the interface, with no component library yet. | Stack | The admin form design starts |
