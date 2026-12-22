---
title: "Test data"
type: reference
status: accepted
created: 2026-12-22
updated: 2026-12-22
related: [README.md, principles.md, browser-tests.md, ../adr/0018-integration-tests.md, ../adr/0017-soft-delete.md]
tags: [testing, fixtures, integration, rls, seed]
---

# Test data

Rules for rows that an integration or browser test creates.

## Lifecycle

| Stage | Client | Rule |
| --- | --- | --- |
| Create | Service role | Create the members, lessons and other rows the test needs, with fresh ids |
| Act | The member's session, signed in through the Supabase client | Call the same path that the application calls |
| Assert | The member's session | Assert on the test's own ids only |

- Never create and act through the same client.
- Never assert through the service role. It bypasses RLS and hides the bug the test exists to catch.
- A test removes nothing. Attempts, members and published lessons cannot be removed ([ADR-0018](../adr/0018-integration-tests.md)). CI resets the database for each run.
- A test never depends on rows that another test left behind.
- Give every unique value, such as an email, a fresh value on each run. Parallel workers and repeat runs then never collide.

## Seed and test rows

| | Test rows | Seed |
| --- | --- | --- |
| Purpose | Prove one behavior | Let a person explore the app |
| Size | The minimum for the assertion | Broad and coherent |
| Created by | The test | `npm run db:seed` |

- A test may read seed rows. It never changes them.
- A test that changes data creates its own rows.

## Access rules

- Each policy test acts as every caller that ADR-0018 lists: an admin, a member, another member, a suspended member, a removed member and a signed-out caller.
- Every denial has an allowed twin. Assert that the right caller sees the row and that the wrong caller does not. A denial alone also passes when a broken policy refuses everyone.
- Cover writes as well as reads: the wrong caller cannot insert, update or delete.
- When server code and a policy enforce the same rule, test each one alone. Either one alone must still refuse.

## Constraints

Test each unique key, foreign key and check constraint that carries a business rule. A duplicate is refused. A soft-deleted row stays readable where [ADR-0017](../adr/0017-soft-delete.md) says so.

## Auth users

- Create auth users through the Auth Admin API. Never insert into tables that Supabase Auth owns.
- For an email link, record the time before the request and filter the inbox by it. Never clear a shared inbox.
- After a change to auth settings or an email template, restart the local stack before you trust a result.
