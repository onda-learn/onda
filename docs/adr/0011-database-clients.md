---
title: "ADR-0011: Give each database client one job"
type: adr
id: ADR-0011
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0002-access-and-realtime.md, 0003-file-storage.md, 0004-agent-runtime.md, 0010-member-rights.md, ../features/learning-progress.md]
tags: [access, service-role, scoring, rpc, idempotency]
---

# ADR-0011: Give each database client one job

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-21.

[ADR-0032](0032-service-client-steps.md) refines decision 2 with two more steps for the service client. [ADR-0029](0029-worker-database-access.md) refines decision 18: the worker opens a direct connection. [ADR-0035](0035-member-drafts-and-shared-lessons.md) decision 11 replaces decision 13: the server stores an attempt or progress for a shared or a published lesson. [ADR-0047](0047-sign-up-as-self-service-invitation.md), once accepted, adds one step that runs for a visitor with no session: sign-up.

## Context

[ADR-0001](0001-nextjs-and-supabase.md) lets RLS decide reads and makes the server score answers. Three questions stay open:

- Which code may use the service role, which bypasses RLS?
- How does a learner's answer get scored when the learner must never read the answer key?
- How does a change to several rows stay atomic? The Supabase client offers no transaction.

The [lesson experience](../../_bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md) adds one more rule. A retry after a lost connection must not create a second attempt.

## Decision drivers

1. A learner must not obtain a correct answer before submitting.
2. Access rules must live in one place.
3. Privileged code must be small enough to review in one sitting.
4. A repeated request must have no second effect.

## Options considered

| Topic | Option | Advantages | Disadvantages |
| --- | --- | --- | --- |
| Privileged steps | **The member client proves the right, then the service client acts** | Rights stay in RLS. Privileged logic stays in TypeScript, in one folder. | The server holds the service key |
| Privileged steps | Functions that run with their owner's rights | No service key in the app | Each function is its own access boundary. Logic moves into SQL. |
| Privileged steps | Service client for all server work | Simple queries | Every access rule exists again in TypeScript |
| Atomic writes | **One Postgres function per atomic write** | Uses the Supabase client only | Some logic lives in SQL |
| Atomic writes | A direct Postgres connection | Transactions in TypeScript | A second access path and a pooler to configure |

## Decision

We will give each client one job, and we will run each atomic write in one Postgres function.

### Clients

1. The member client carries the member's session. The server uses it for every read and every draft write, so RLS applies.
2. The service client performs four steps only: sign a storage URL, keep the file row of that object, score an answer, and write a learning record.
3. Before each service-client step, the server reads the governing row through the member client. A missing row ends the request.
4. The member id for a service-client write comes from the verified session, never from request data.
5. Only `server/privileged/` imports the service client. A lint rule enforces the boundary.
6. The browser calls Supabase for signed uploads and playback only. The browser sends no table query.
7. RLS still treats every table as reachable by a direct request with a member token.

### Scoring

8. Correct answers and feedback live in rows that only admins can read. Question and choice text live in rows that learners can read.
9. The scoring action checks lesson access, reads the key, stores the attempt and returns the result.
10. The response carries feedback for the submitted choice only.
11. The browser creates one attempt id per submission. The server stores an attempt once per id and returns the stored result on a repeat.
12. Members hold no insert, update or delete right on attempts or progress.
13. The server stores an attempt or progress only for a published lesson. A preview of a draft scores with the key that the admin can read, and stores nothing.

### Atomic writes

14. A write that changes several rows together runs in one Postgres function. A write that touches one row uses the client directly.
15. A function runs with the caller's rights unless a decision above names its step.
16. A function that runs with its owner's rights checks the caller's rights in its own body.
17. A refusal raises a custom SQLSTATE. One server module maps each SQLSTATE to an action error code.
18. Application code opens no direct Postgres connection in v0.1. Agent tools add that path later, under [ADR-0004](0004-agent-runtime.md).

## Consequences

### Easier

- A reviewer finds every use of the service role in one folder.
- Scoring, signing and learning records follow the pattern that [ADR-0003](0003-file-storage.md) set for files.

### Harder

- A fault in `server/privileged/` bypasses RLS. That folder needs the strictest review.
- An atomic write needs a migration for its function.
- A learner can still guess a single-choice answer by retrying. The lesson design permits retries.

## Confirmation

- A test reads the answer key as a member and receives no row.
- A test inserts an attempt as a member and is refused.
- A test submits an answer in a draft preview. No attempt and no progress exist afterwards.
- A test submits the same attempt id twice. One attempt exists, and both responses match.
- A lint rule rejects a service-client import outside `server/privileged/`.

## Links

- [ADR-0010: member rights](0010-member-rights.md)
- [Practice and progress](../features/learning-progress.md)
