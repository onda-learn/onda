---
title: "ADR-0001: Build Community v1 with Next.js and Supabase"
type: adr
id: ADR-0001
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-20
related: [README.md, 0006-agent-runs.md, ../data-models/README.md]
sources: [../../README.md, ../research/README.md, ../../LICENSE.md]
tags: [stack, nextjs, supabase, realtime, rag]
---

# ADR-0001: Build Community v1 with Next.js and Supabase

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

The Context lists realtime, groups and RAG as first-version scope. v0.1 ships none of them ([ADR-0014](0014-no-worker-in-v0-1.md)). The browser sends no table query, so the "reads" arrow of the diagram no longer applies ([ADR-0011](0011-database-clients.md)).

[ADR-0006](0006-agent-runs.md) replaces one clause: the worker, not the Next.js server, calls AI providers for live requests.

## Context

Onda has no application code yet. The first version has this scope:

- The Community edition serves one organization per installation. Each organization hosts its own installation.
- The first client is a mobile web app.
- Learners see progress live, study in groups and join quiz contests in real time.
- AI coaches answer from the organization's own documents, so retrieval-augmented generation (RAG) is a core feature.
- Organizations can bring their own AI key or run a local model.
- The maintainer plans to sell commercial licenses. Onda must not include GPL or AGPL code.

Onda has no SaaS plan. An Enterprise edition may follow.

## Decision drivers

1. Realtime features and RAG in the first version.
2. Little custom backend code.
3. Simple deployment for a small organization.
4. The maintainer's experience with Next.js and Supabase.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Next.js + Supabase** | Supabase supplies auth, storage, realtime and pgvector. One framework covers UI and API. The maintainer knows both. | Self-hosting runs more services. Long jobs need a separate worker. |
| **Vite + Hono + Supabase** | The app is lighter. Jobs can share the server process. | The project maintains two tools. The maintainer has less experience with Hono. |
| **Node app + plain Postgres** | Self-hosting needs two services. | The project must assemble auth, file access and realtime. |
| **Fork Mentingo** (MIT) | Many LMS and AI features exist already. | The codebase targets larger enterprises. It also needs Redis. |

## Decision

We will build Onda Community v1 with Next.js and Supabase. Supabase covers realtime, auth, storage and vector search with little custom backend code. The maintainer already knows both tools.

| Part | Choice |
| --- | --- |
| Mobile web app and API | Next.js, installable as a PWA |
| Database, auth and files | Supabase |
| Realtime | Supabase Presence and Broadcast |
| RAG | pgvector and Postgres full-text search, combined as hybrid search |
| Long jobs | One Node worker that shares the app's codebase and Docker image |
| AI providers | Vercel AI SDK, with support for OpenAI-compatible local models |
| Hosting | Supabase Cloud or self-hosted Supabase, chosen by each organization |

```mermaid
flowchart LR
  P[Mobile browser] --> N[Next.js app]
  P -->|sign-in, reads, realtime, uploads| S[(Supabase)]
  N --> S
  W[Node worker] --> S
  N --> A[AI provider or local model]
  W --> A
```

Three rules apply to all code:

1. Row Level Security (RLS) policies decide who can read data. AI coaches search with the learner's permissions. The service role bypasses RLS. Only server-side code uses it, and never for a coach's search.
2. The Next.js server scores answers, publishes lessons and calls AI providers for live requests. The browser never scores an answer.
3. The Community schema has no tenant identifier.

## Consequences

### Easier

- The team writes less code for auth, files and realtime.
- Small organizations can use Supabase Cloud and avoid running the database stack.

### Harder

- Self-hosted organizations must operate and upgrade several Supabase services. Supabase [recommends 8 GB of RAM or more](https://supabase.com/docs/guides/self-hosting/docker) for its full stack.
- Access rules live in SQL, so each policy needs tests.
- The worker needs a container host. A Vercel deployment must run the worker elsewhere.
- A later move away from Supabase would require replacing auth, storage, realtime and data access.

### Deferred

- Detailed architecture waits for the Product Brief.
- Multi-tenancy waits for a SaaS decision.
- Chat integrations, video transcoding and OCR for scanned documents are outside this decision.

## Confirmation

- The same migrations install Onda on Supabase Cloud and on self-hosted Supabase.
- The maintainer reviews this choice when planning the next version.

## Links

- [Onda vision](../../README.md)
- [Research plan](../research/README.md)
- [Supabase: Broadcast and Postgres Changes](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes)
- [Supabase: hybrid search](https://supabase.com/docs/guides/ai/hybrid-search)
- [Supabase: RAG with permissions](https://supabase.com/docs/guides/ai/rag-with-permissions)
