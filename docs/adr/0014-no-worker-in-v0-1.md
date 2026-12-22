---
title: "ADR-0014: Ship v0.1 without the worker"
type: adr
id: ADR-0014
template: decision-record
version: 1.4.0
status: deprecated
deciders: [Lưu Trọng Hiếu]
created: 2026-12-21
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0003-file-storage.md, 0006-agent-runs.md, 0007-document-ingestion.md]
tags: [worker, deployment, scope, files]
---

# ADR-0014: Ship v0.1 without the worker

## Status

**Deprecated** on 2026-12-22. Accepted by Lưu Trọng Hiếu on 2026-12-21.

This record holds a release plan, and an ADR holds no release plan ([Where a fact lives](../README.md#where-a-fact-lives)). What ships in a release is decided in the PRD and the tickets. The worker of [ADR-0001](0001-nextjs-and-supabase.md) and [ADR-0006](0006-agent-runs.md) stands as decided there. The text below is kept as a record.

This record delays decision 5 of [ADR-0003](0003-file-storage.md), the cleanup job, until the worker ships. It replaces no decision.

## Context

[ADR-0001](0001-nextjs-and-supabase.md) provides one Node worker for long jobs. Three records give it work: agent runs, document ingestion and the cleanup of unlinked files.

The v0.1 release has no AI and no realtime feature. It stores lesson sources and does not index them. Only the cleanup job has work to do.

## Decision drivers

1. A small organization must be able to install the pilot with few parts.
2. No later feature must need a data migration because the worker came late.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **No worker in v0.1** | Two parts to deploy. No queue to operate. | Abandoned uploads stay in storage |
| Ship the worker for cleanup only | Storage stays clean | A third process, a queue and health checks for one small job |
| Clean up inside a web request | No extra process | A request can end before the cleanup does |
| Clean up with a database schedule | No extra process | SQL cannot delete a storage object |

## Decision

We will deploy v0.1 as the Next.js application and one Supabase project.

1. No worker, pg-boss queue, Realtime channel, vector index or AI call ships in v0.1.
2. No v0.1 module imports an AI SDK. The release runs with no AI provider configured.
3. From the first release, a file is linked when an activity or a source references its row. The cleanup job can then find every unlinked file.
4. The worker ships with the first feature that needs a long job.

## Consequences

### Easier

- An operator runs one container beside Supabase.
- The pilot has no queue or worker to monitor.

### Harder

- An upload that an admin abandons stays in storage until the worker ships.
- The first AI feature must deliver the worker, the queue and their health checks together.

## Confirmation

- A fresh installation serves a lesson with one application container and no AI key.
- A test abandons an upload and finds its file row with no reference.

## Links

- [ADR-0006: agent runs](0006-agent-runs.md)
- [ADR-0007: document ingestion](0007-document-ingestion.md)
