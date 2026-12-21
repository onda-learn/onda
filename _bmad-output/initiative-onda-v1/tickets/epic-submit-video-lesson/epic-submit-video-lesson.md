---
type: epic
title: Submit a video lesson
parent: initiative-onda-v1
covers: [CAP-2, E02]
okrs: [OKR-3]
invariants: [INV-4]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
refined: true
risk: high
---

# Submit a video lesson

## Description

In v0.1 an admin or the operator authors a lesson in Supabase Studio, not in an Onda form (ADR-0019). One Postgres function loads a whole lesson from one JSON document as a draft, so sample lessons and hand-written lessons enter the same rows a later form will write. Video upload and lesson documents follow after the MVP boundary.

## Outcome

An admin turns a ready video link and quiz notes into a saved draft from one file (OKR-3), without an Onda form.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | Time to share | None | Open (OQ-1) | Open | Open | Stopwatch from a ready video and quiz notes to a published lesson; `lessons.created_at` marks the start | 1 |

## Invariants

- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.

## Requirements

- **E02-REQ-01 — Import:** WHEN an allowed caller passes one lesson document to the import function, the database shall create one draft with all its parts.
- **E02-REQ-02 (OKR-3) — Start time:** WHEN the import function creates a lesson, the database shall record `created_at`.
- **E02-REQ-03 — All or nothing:** IF any part of the document fails validation, THEN the import function shall create nothing and name the failing part.
- **E02-REQ-04 — Kind shapes:** The import function shall validate every activity, question and key against its ADR-0016 shape.
- **E02-REQ-05 — Link allow-list:** The import function shall accept only HTTPS links that the ADR-0013 allow-list classifies, and reject embed code.
- **E02-REQ-06 — Allowed callers:** IF the caller is neither an active admin nor the Studio database role, THEN the import function shall refuse.
- **E02-REQ-07 — Studio use:** The import function shall run from the Studio SQL editor and from the seed.
- **E02-REQ-08 — Sample files:** The repository shall hold two sample lesson documents, one ordered Video, Quiz, Video, Quiz.
- **E02-REQ-09 — Reorder keeps content:** WHEN a draft's activities change position, the database shall keep every activity id and its questions and keys.
- **E02-REQ-10 — Revoked admin:** IF an admin's right is revoked, THEN the database shall refuse that member's next draft write in the same session.
- **E02-REQ-11 — Video upload:** WHEN an admin chooses a video file, the server shall check type and size, then issue a signed resumable upload token.
- **E02-REQ-12 — Rejected file:** IF a file has an unsupported type, an SVG type or exceeds the size limit, THEN the server shall refuse it with the reason.
- **E02-REQ-13 — Verify and link:** WHEN an upload finishes, the server shall find the object, recheck type and size, mark it verified and link it.
- **E02-REQ-14 — Upload playback:** WHEN an admin or a member plays an uploaded video they may read, the server shall sign a one-hour URL.
- **E02-REQ-15 — Draft file denial:** IF a non-admin requests a playback URL for a file of a draft, THEN the server shall refuse it.
- **E02-REQ-16 — Source documents:** WHEN an admin uploads a PDF, DOCX or Markdown source, the server shall store it privately and link it to the draft.
- **E02-REQ-17 — Sources private:** IF a non-admin requests a lesson source or its file, THEN the server shall refuse it, before and after publication.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Load a lesson from one JSON document | E02-REQ-01 to E02-REQ-10 | INV-4 | OKR-3 |
| **2** | Upload videos and source documents (after MVP, thin) | E02-REQ-11 to E02-REQ-17 | INV-4 | None |

## Done when

- The two sample documents load as drafts from the seed and from the Studio SQL editor.
- Integration tests prove the all-or-nothing refusal, the link allow-list, the caller check, reorder preservation and the revoked-admin refusal (checks 4, 9).
- After 2.2, an interrupted upload resumes, and the draft-file and source requests are refused (checks 1, 2, 6, 7).
- `docs/features/lesson-activities.md`, `docs/features/lesson-media.md` and `docs/workflows/prepare-lesson.md` say `Built` for what shipped.

## Boundaries

- Non-goal: the lesson form, upload screen and sources screen in v0.1 (cut; ADR-0019).
- Non-goal: AI quiz drafting, transcription, ingestion and indexing of sources.
- Non-goal: transcoding and the unlinked-file cleanup job (ADR-0014).
- Touch point: tables, buckets and database rules; owner: epic-connect-invited-members (8.4).
- Touch point: publication of a loaded draft; owner: epic-publish-lesson (3.1).

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Video sources
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-4, AD-6, AD-8, AD-9)
- adr — docs/adr/0019-studio-authoring.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/lesson-activities.md
- feature — docs/features/lesson-media.md
- workflow — docs/workflows/prepare-lesson.md

## Notes

- Decision (2026-12-21): Scope change. No admin screen ships in v0.1. Story 1 is data-layer only. Story 2 stays a thin entry after the MVP boundary; its upload control waits for an admin screen decision.
- Assumption: The import function classifies links with the ADR-0013 allow-list, so a later form calls the same server function.
