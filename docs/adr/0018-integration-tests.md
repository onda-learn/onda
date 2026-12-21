---
title: "ADR-0018: Test access rules with integration tests on a real database"
type: adr
id: ADR-0018
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-21
related: [README.md, 0002-access-and-realtime.md, 0010-member-rights.md, 0011-database-clients.md, 0013-video-playback.md, 0015-cloud-and-self-hosted.md, 0019-studio-authoring.md]
tags: [testing, rls, vitest, playwright]
---

# ADR-0018: Test access rules with integration tests on a real database

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

## Context

[ADR-0002](0002-access-and-realtime.md) puts access rules in SQL and asks for a test of each policy. It names no tool.

- Most v0.1 correctness sits in RLS policies, Postgres functions and server actions.
- A browser test is slow, and a denial is hard to reach through a screen.
- The maintainer has run this stack in production with one test runner.

## Decision drivers

1. Each access rule must have a test that fails when the rule breaks.
2. A contributor must learn one test runner.
3. The test must use the path that the application uses.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Vitest against the local Supabase stack** | One runner for unit and integration tests. Tests call the same client as the app. | Needs the local stack in CI |
| pgTAP through the Supabase CLI | Runs inside the database, fast | A second language and runner. Skips the API layer and its grants. |
| Browser tests for access rules | Proves the whole path | Slow and unstable. Most denials have no screen. |

## Decision

We will test in three bands, each with one job.

| Band | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | Logic that needs no database: validation, URL classification, scoring rules |
| Integration | Vitest against the local Supabase stack | Every policy, grant, constraint and Postgres function |
| Browser | Playwright on a production build | The happy path of each release check, at a phone viewport |

1. Each policy ships with an integration test in the same pull request.
2. The test acts as an admin, a member, another member, a suspended member, a removed member and a signed-out caller.
3. A test signs in through the Supabase client, as the application does. A rule that binds every role also gets a test on a direct privileged connection, as Studio connects ([ADR-0019](0019-studio-authoring.md)).
4. A denial, an edge case and a refusal go to the integration band, never to the browser band.
5. CI runs all three bands. A release also passes the browser band on a Cloud project and on a self-hosted stack ([ADR-0015](0015-cloud-and-self-hosted.md)).

## Consequences

### Easier

- A contributor writes every test in TypeScript.
- A broken grant fails a test, because the test goes through the API.

### Harder

- CI must start the local Supabase stack, which adds minutes to each run.
- The browser band plays a local MP4 file. Playback from YouTube, Vimeo and HLS stays a manual pass on phones ([ADR-0013](0013-video-playback.md)).
- Integration tests share one database, and many rows cannot be removed: a published lesson, an attempt, a member. Each test creates rows with fresh ids and asserts on its own ids only. CI resets the database for each run.

## Confirmation

- CI fails when a table has a policy without a test file.
- The integration band covers every denial named in the v0.1 release checks.

## Links

- [Supabase: testing overview](https://supabase.com/docs/guides/local-development/testing/overview)
