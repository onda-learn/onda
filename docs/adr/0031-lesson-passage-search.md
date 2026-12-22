---
title: "ADR-0031: Search lesson text as indexed passages"
type: adr
id: ADR-0031
template: decision-record
version: 1.4.0
status: accepted
deciders: [Lưu Trọng Hiếu]
created: 2026-12-22
updated: 2026-12-22
related: [README.md, 0007-document-ingestion.md, 0008-model-classes.md, 0010-member-rights.md, 0028-job-queue.md, 0029-worker-database-access.md, ../data-models/public/lesson-passages.md, ../features/companion.md]
tags: [search, retrieval, lessons, embeddings]
---

# ADR-0031: Search lesson text as indexed passages

## Status

**Accepted** by Lưu Trọng Hiếu on 2026-12-22. It records a choice that the code already makes.

## Context

The companion answers a question that belongs to no lesson from the lessons a learner may open. [ADR-0007](0007-document-ingestion.md) decided how Onda searches ingested documents. Document ingestion is not built, and lesson text needs none of it: a lesson holds a title, a goal and video transcripts.

## Decision drivers

1. A learner must find only text they may read.
2. Search must work in Vietnamese typed with or without accents.
3. The index must never hold an answer.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **A table of passages derived from published lessons** | Small. Reuses the ranking rules of ADR-0007. | A second index beside the future document index |
| Wait for document ingestion and treat a lesson as a document | One index | Blocks the companion on a large feature |
| Search the lesson tables directly | No derived data | No ranking by meaning. Transcripts are stored as one value for each video. |

## Decision

We will index the text of published lessons as passages and search those.

1. A passage holds a lesson's title and goal, or consecutive lines of one video's transcript with its start time.
2. No passage holds an answer key, an explanation, a question's choices or an admin's source.
3. A scheduled worker job builds the passages of each published lesson and replaces them as a whole when the lesson or the embedding model changes.
4. One function searches by meaning and by words and merges both rankings, with the rules of [ADR-0007](0007-document-ingestion.md): reciprocal rank fusion, exact vector comparison, and only vectors of the current embedding model.
5. The function runs with the caller's rights. A passage is readable when its lesson is published and not deleted.
6. Text search removes accents and uses no stemming.
7. With no embedding model configured, nothing is indexed and the companion says it cannot search the learner's lessons.

## Consequences

### Easier

- The companion names the lesson and the place in the video where an answer sits.
- A change of embedding model needs only a new index pass.

### Harder

- A lesson is missing from search until its next index pass.
- Exact comparison reads every vector. A large library needs an approximate index and a new decision.
- Document search, when built, adds a second index with the same ranking rules.

## Confirmation

- A test searches as a member for text of a draft lesson and of a deleted lesson. It finds neither.
- A test searches a Vietnamese phrase without accents and finds its passage.
- A test reads every passage of the sample lessons and finds no answer key and no choice text.

## Links

- [ADR-0007: document ingestion](0007-document-ingestion.md)
- [`lesson_passages`](../data-models/public/lesson-passages.md)
