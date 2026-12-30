---
title: "ADR-0051: Index a lesson's references with its other text"
type: adr
id: ADR-0051
template: decision-record
version: 1.4.0
status: proposed
deciders: [Lưu Trọng Hiếu]
created: 2026-12-30
updated: 2026-12-30
related: [README.md, 0003-file-storage.md, 0007-document-ingestion.md, 0031-lesson-passage-search.md, ../data-models/public/lesson-passages.md, ../data-models/public/lesson-sources.md, ../features/lesson-media.md]
tags: [search, retrieval, lessons, documents]
---

# ADR-0051: Index a lesson's references with its other text

## Status

**Proposed** on 2026-12-30.

It refines [ADR-0007](0007-document-ingestion.md) and [ADR-0031](0031-lesson-passage-search.md) for a document that belongs to one lesson. ADR-0031 expected a second index for documents.

## Context

An author can give a lesson [references](../features/lesson-media.md#references): typed text or a file. The companion answers learners from them.

- Lesson text already has an index of passages, which follows the read rule of its lesson.
- That index covers published lessons only. It is empty when no embedding model is configured.
- A file needs its text extracted before a model can read it.

## Decision drivers

1. A reference must follow the read rule of its lesson.
2. One question must rank a video, a slide and a reference against each other.
3. The companion must read the open lesson's references without an embedding model.

## Options considered

| Option | Advantages | Disadvantages |
| --- | --- | --- |
| **References in the lesson's passage index** | One read rule, one ranking and one job | A library document that belongs to no lesson still needs its own index |
| A second index for documents | Also fits a shared library | Two searches with scores that cannot be compared. A second copy of the read rule. |
| Keep the file and extract its text in the worker | The author can open the original again | Storage, a job, a waiting state and a failure state for a text that learners never download |
| No index, only a tool that reads the open lesson | Smallest | The companion finds nothing outside the lesson |

## Decision

We will treat typed text and the text of a file as one kind of lesson text, and index it with the lesson.

1. A reference is stored as text. A file is one way to enter that text, with the formats of [ADR-0007](0007-document-ingestion.md).
2. The server extracts the text of a file inside the request and returns it to the author, who saves it. Onda keeps no file, so a reference has no pending state and needs no worker job. The readers of PDF and DOCX files run in a thread of their own, which the server stops at a limit of memory or time. Two of them run at once, and the server refuses a third file for that moment. A small file can unpack to gigabytes or keep a reader busy for minutes.
3. The index job adds the references of a published lesson to that lesson's passages.
4. Inside a lesson, a tool reads the references directly, with the caller's rights. It uses no index.
5. A private note is a different kind. No learner-facing tool and no passage holds one.
6. The companion receives a reference as marked data, never as instructions ([ADR-0022](0022-agent-reply-guardrails.md)).

## Consequences

### Easier

- One search covers everything a lesson says.
- An installation without an embedding model still answers inside a lesson.
- The author sees the extracted text before learners can get it.

### Harder

- A learner's own rights read the reference, so it is not secret from a learner who can open the lesson.
- A long file adds many passages, and the search compares every vector.
- The author keeps the original file. Onda cannot give it back.
- A request must finish the extraction, so a file has a small size limit.

## Confirmation

- A test reads a lesson as a member who may open it. It gets the reference and no note.
- A test does the same as a member who may not open the lesson. It gets neither.
- A test searches for text that only a reference holds and finds its lesson.
- A test searches for text that only a note holds and finds nothing.

## Links

- [ADR-0007: document ingestion](0007-document-ingestion.md)
- [ADR-0031: lesson passages](0031-lesson-passage-search.md)
