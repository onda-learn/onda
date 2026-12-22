---
title: "ADR-0028: Queue jobs in Postgres with pg-boss, and let the worker create the queues"
type: adr
id: ADR-0028
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0006-agent-runs.md, 0015-cloud-and-self-hosted.md, 0027-companion-memory.md]
tags: [worker, queue, jobs]
---

# ADR-0028: Queue jobs in Postgres with pg-boss, and let the worker create the queues

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22. It records a choice that the code already makes.

It refines decision 2 of [ADR-0015](0015-cloud-and-self-hosted.md): the queue's own schema is the one set of database objects that no migration creates.

## Context

The worker runs agent runs, the lesson index and the companion's tidy-up. Each needs a job that survives a restart, retries, and sometimes starts later.

- [ADR-0001](0001-nextjs-and-supabase.md) allows no service beside Postgres and the worker.
- A run must be queued in the same transaction that stores the member's message ([ADR-0006](0006-agent-runs.md)).
- Both Supabase Cloud and a self-hosted stack must work ([ADR-0015](0015-cloud-and-self-hosted.md)).

## Decision drivers

1. No new service to host.
2. A job commits or rolls back with the write that caused it.
3. The library must be usable under Onda's licences.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **pg-boss** | Runs on Postgres alone. Retries, delay, schedules and dead letters exist. MIT licence. | It owns a schema that it creates and upgrades itself |
| Supabase Queues (pgmq) | Part of the platform | Fewer features. Availability differs between Cloud and older self-hosted versions. |
| A table of our own | Full control | We would write and own locking, retries and schedules |
| Redis with a queue library | Mature tools | A second service to host |

## Decision

We will queue jobs with pg-boss in the application database.

1. Code declares each job in one registry: its name, payload schema, retry limit and, where needed, a schedule, a dead-letter job and a queue policy.
2. The web application queues a job inside the caller's open transaction. It never needs a running worker to do so.
3. The worker creates the queue schema and every queue when it starts, and applies the registry's limits to queues that exist.
4. A job that must wait is queued with a start time. Where one waiting job for each key is enough, the queue's upsert by key replaces the waiting job.
5. The worker connects with a direct or session connection, never through a transaction pooler.
6. A job payload is never logged. It can hold member text.

## Consequences

### Easier

- An operator runs Postgres and one worker, on Cloud and on a self-hosted stack alike.
- A failed request leaves no orphan job.

### Harder

- A fresh installation cannot start an agent run until the worker has started once. Setup must say so.
- A Postgres function that queues a run writes to the queue's own table, so a major version of the library can need a migration.
- Job history lives in the application database and needs the queue's own cleanup.

## Confirmation

- A test queues a job in a transaction, rolls it back and finds no job.
- A test queues two delayed jobs with one key and finds one, due at the later time.
- A test starts a worker on a database without the queue schema and finds every registered queue.

## Links

- [ADR-0006: agent runs](0006-agent-runs.md)
- [ADR-0015: Cloud and self-hosted](0015-cloud-and-self-hosted.md)
