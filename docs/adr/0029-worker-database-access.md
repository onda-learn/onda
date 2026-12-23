---
title: "ADR-0029: Give the worker its own database connection, and run member work under the member's identity"
type: adr
id: ADR-0029
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0004-agent-runtime.md, 0006-agent-runs.md, 0010-member-rights.md, 0011-database-clients.md, 0027-companion-memory.md, 0028-job-queue.md]
tags: [worker, access, rls, agents]
---

# ADR-0029: Give the worker its own database connection, and run member work under the member's identity

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22. It records a choice that the code already makes.

It refines decision 18 of [ADR-0011](0011-database-clients.md), which kept application code off a direct Postgres connection, and it states the mechanism behind decision 7 of [ADR-0004](0004-agent-runtime.md).

[ADR-0036](0036-image-model.md) adds one exception to decision 4: the tool that generates an image stores its file through the service client.

## Context

The worker has no browser session. It still reads and writes for a member: a tool reads a lesson, the companion stores a memory.

- RLS decides who can read data, and a tool acts as the member ([ADR-0004](0004-agent-runtime.md), [ADR-0010](0010-member-rights.md)).
- The worker must also keep its own records: runs, steps, messages and the lesson index.
- The Supabase client needs a member's token, which the worker does not hold.

## Decision drivers

1. Member work in the worker must pass the same RLS policies as a request from the browser.
2. One member's identity must never leak to the next job on a pooled connection.
3. The web application must keep its single access path.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A direct connection that takes the member's role for one transaction** | The same policies apply. No token to mint or store. | The worker's own connection bypasses RLS and must be kept to bookkeeping |
| Mint a member token and use the Supabase client | One client everywhere | The worker would hold the signing secret, and long runs outlive a token |
| Service client with checks in TypeScript | Simple queries | Every access rule exists twice |

## Decision

We will let the worker, and only the worker, open a direct Postgres connection.

1. The worker's connection writes its own bookkeeping: runs, steps, messages, the run channel and derived rows such as the lesson index.
2. Work for a member runs in one transaction that takes the `authenticated` role and the member's id as the claim that RLS reads. Both settings end with the transaction.
3. A read tool gets a read-only transaction. No statement in member work runs longer than five seconds.
4. Every tool body, the companion's memory writes and its tidy-up read and write through that member transaction. None uses the service role.
5. The web application opens no direct connection. It keeps the clients of [ADR-0011](0011-database-clients.md).

## Consequences

### Easier

- A tool cannot return a row that the member could not read in the app.
- A new tool needs no access rule of its own.

### Harder

- The worker holds a connection string with full rights. A bug in bookkeeping code is not stopped by RLS.
- Outside `server/worker/`, a lint rule rejects any import of the database driver except a type import. Tests, evals and scripts are exempt.
- A table that the worker must write for a member needs a policy that lets the member write it.

## Confirmation

- A test runs a tool as one member and asks for another member's row. It gets nothing.
- A test runs two member transactions in turn on one connection and finds no claim left from the first.
- A test calls a write inside a read tool and gets a refusal.

## Links

- [ADR-0004: agent runtime](0004-agent-runtime.md)
- [ADR-0011: database clients](0011-database-clients.md)
- [ADR-0028: job queue](0028-job-queue.md)
