---
title: "ADR-0007: Ingest documents in the worker and search them with hybrid search"
type: adr
id: ADR-0007
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-20
updated: 2026-12-22
related: [README.md, 0001-nextjs-and-supabase.md, 0002-access-and-realtime.md, 0003-file-storage.md, 0004-agent-runtime.md, 0006-agent-runs.md]
tags: [rag, ingestion, search, embedding]
---

# ADR-0007: Ingest documents in the worker and search them with hybrid search

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-20.

[ADR-0031](0031-lesson-passage-search.md) applies the ranking rules of this record to lesson text, which needs no ingestion.

## Context

Both agents need the organization's documents. Many models cannot read PDF or Word files, and a whole library does not fit in a prompt.

Ingestion is a processing job. It has no persona, conversation or tools, so it is not an agent.

## Decision drivers

1. Search must follow the same access rule as the document.
2. A reader must be able to check an answer against its source.
3. An organization must be able to change its embedding model.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **Hybrid search in Postgres** | Finds both meaning and exact terms. RLS applies. | Onda maintains the ranking query |
| Vector search only | Simple query | Misses codes, names and rare terms |
| A separate search service | Better language support | Adds a service and a second copy of the access rules |
| Send whole documents to the model | No index | Costs too much, and fails for large libraries |

## Decision

We will ingest documents with a worker job and search them with hybrid search in Postgres.

### Ingestion

1. A job extracts the text, splits it by heading into sections, splits sections into chunks, and creates embeddings.
2. Each section keeps its page or heading, so an answer can link to it.
3. The first version accepts PDF files that contain text, DOCX and Markdown. Extraction runs inside the worker.
4. A new version of a document replaces the old one only after its ingestion succeeds.
5. Settings hold one embedding model, separate from the chat model. Each chunk stores the name of the model that made its vector.
6. A change of embedding model starts a job that processes every document again. Search uses the old vectors until the job finishes.

### Search

7. One SQL function runs the vector search and the text search, then merges them with reciprocal rank fusion. It runs with the caller's rights, so RLS applies.
8. The first version compares vectors without an approximate index. This gives exact results and accepts any vector size. Add an index when measurements show a need.
9. Agents get two `read` tools. One finds matching chunks. The other reads the whole section around a chunk, so a rule is not cut in half.

## Consequences

### Easier

- Search needs no extra service or second set of access rules.
- A failed document shows its error and can be processed again.

### Harder

- Search time grows with the number of chunks until an index exists.
- Reading whole sections uses more tokens than reading chunks.
- Postgres has no built-in Vietnamese text search configuration. Text search starts with the `simple` configuration and accent removal.
- A scanned PDF has no text, so ingestion must reject it with a clear message.

## Confirmation

- A test searches as a member without access and receives no chunk, title or count.
- A set of Vietnamese and English questions checks that the right section appears in the results.

## Links

- [Supabase: hybrid search](https://supabase.com/docs/guides/ai/hybrid-search)
- [Supabase: RAG with permissions](https://supabase.com/docs/guides/ai/rag-with-permissions)
