---
id: 12
type: story
title: "Lesson text is indexed and searched as the member"
parent: epic-practice-with-companion
covers: [E04-REQ-60, E04-REQ-61, E04-REQ-62, E04-REQ-63, E04-REQ-64]
okrs: []
invariants: [INV-7]
context:
  - docs/adr/0007-document-ingestion.md
  - docs/adr/0008-model-classes.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/data-models/public/lesson-passages.md
  - docs/data-models/public/lesson-activities.md
  - docs/features/companion.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/README.md
after: [2, 10, 11]
refined: true
hitl: false
risk: high
---

# Lesson text is indexed and searched as the member

## Description

Mây must find the right piece among all the lessons a learner may read. This story applies the hybrid search of ADR-0007 to lesson text: the title, the goal and each Video's transcript. It builds the index, the job that fills it, the embedding setting and the search function. The tools that let Mây search come in stories 4.6 and 4.7. Source documents (PDF, DOCX) are not indexed: only admins read them.

## Requirements

- **E04-REQ-60 — Table:** One migration shall create `lesson_passages` exactly as its data-model page states, with its access rule. A member reads a piece only when its lesson is published and not deleted.
- **E04-REQ-61 — Pieces:** The index of a lesson shall hold one `summary` piece with its title and goal, and `transcript` pieces that join consecutive passages of each Video's transcript up to about 600 characters, each keeping the start time of its first passage. It holds no answer key, explanation, choice, note or source document.
- **E04-REQ-62 — Embedding setting:** One more setting, `ONDA_MODEL_EMBEDDING`, shall name the embedding model in the form `openai-compatible:<model id>`, on the same endpoint as the other classes. The gateway creates embeddings in batches. With the setting unset, nothing is indexed and search reports that it is unavailable.
- **E04-REQ-63 — Indexing job:** A worker job shall index every published lesson that has no pieces or whose pieces were made by another embedding model. It runs on a schedule and on request by one command. It replaces a lesson's pieces in one transaction, so a reader never sees half an index. A failure for one lesson does not stop the others, and the next run tries again.
- **E04-REQ-64 — Search:** One SQL function shall take the question's text and its vector, rank the pieces once by vector distance and once by text search without accents, merge both rankings with reciprocal rank fusion, and return the best pieces with their lesson, kind, position and start time. It runs with the caller's rights, so a caller gets only pieces they may read. One server function embeds a question and calls it as the member.

## Invariants & Boundaries

- Must not add: a tool for an agent, a screen, ingestion of PDF or DOCX, an approximate vector index.
- A change of embedding model on a live installation (ADR-0007 decision 6) is handled only by indexing again: until the job finishes, lessons not yet indexed again are missing from results. Say so in `CONTRIBUTING.md`.
- Only the gateway imports an AI package.
- Must not change an existing migration.
- No test calls a real provider.

## Verification

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E04-REQ-60 | Read pieces of a published, a draft and a deleted lesson as each of the six callers | Active members and admins read the published lesson's pieces; nobody reads the others; no caller writes | Integration |
| E04-REQ-61 | Build pieces from a lesson with two Videos, one without a transcript, and a quiz with explanations | One summary piece; transcript pieces under the size limit with rising start times; no quiz or key text anywhere | Unit |
| E04-REQ-62 | Embed a batch against the fake endpoint; an endpoint error; the setting unset | Vectors in order; a coded error; "unavailable" and no request | Unit, integration |
| E04-REQ-63 | Run the job on a database with published, draft and already indexed lessons; fail one lesson; run again; change the model name | Only the missing lessons are indexed; the others are untouched; the failed one is indexed on the second run; every lesson is indexed again | Integration |
| E04-REQ-64 | Ask with the words of one piece; ask with a paraphrase whose fake vector is close; ask in Vietnamese without accents; ask as a member about a draft lesson's text | That piece first in each case; no piece of the draft | Integration |
| Regression | The whole existing suite with the setting unset | Passes | All bands |

Verify: After `npm run db:reset`, with the fake endpoint, run the indexing command and search for a phrase of a sample transcript.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-practice-with-companion/epic-practice-with-companion.md
- contract — docs/data-models/public/lesson-passages.md
- decisions — ADR-0007 (decisions 5, 7, 8), ADR-0008 (the `embedding` setting)

## Notes

- Docs sync: the table page and both indexes (Built); `CONTRIBUTING.md` and `.env.example`.
- The fake endpoint needs an embeddings route with vectors a test can predict.
