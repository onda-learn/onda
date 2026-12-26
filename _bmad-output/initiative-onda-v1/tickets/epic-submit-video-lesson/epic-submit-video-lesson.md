---
type: epic
title: Submit a video lesson
parent: initiative-onda-v1
covers: [CAP-2, E02]
okrs: []
invariants: [INV-4]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
refined: true
status: dropped
risk: high
---

# Submit a video lesson

## Description

An admin prepares a lesson in one form: title, goal, ordered videos and quizzes, and private lesson sources, saved with the lesson version (ADR-0012) and server-validated content (ADR-0016). In v0.1 only the storage path is sliced, after the MVP boundary (2.2). The lesson form is later work in this epic.

## Outcome

An admin turns a ready video and quiz notes into a saved draft quickly.

## OKRs

None in v0.1. Time to share is measured once the lesson form ships.

## Invariants

- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.

## Requirements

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
| **2** | Upload videos and source documents (after MVP, thin) | E02-REQ-11 to E02-REQ-17 | INV-4 | None |

## Done when

- After 2.2, an interrupted upload resumes, and the draft-file and source requests are refused in the integration band (checks 1, 2, 6, 7).
- Later: the lesson form passes the reorder part of check 4 and the stale-editor part of check 8.

## Boundaries

- Later work in this epic, unsliced: the lesson form with versioned draft save, link input and preview, quiz editing and the sources section.
- Non-goal: AI quiz drafting, transcription, ingestion and indexing of sources.
- Non-goal: transcoding and the unlinked-file cleanup job (ADR-0014).
- Touch point: tables, buckets and RLS; owner: epic-connect-invited-members (8.4).

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Video sources
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-4, AD-6, AD-8, AD-9)
- adr — docs/adr/0003-file-storage.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/lesson-activities.md
- feature — docs/features/lesson-media.md
- workflow — docs/workflows/prepare-lesson.md

## Notes

- MVP shortcut: content comes from the seed script or from hand edits in Supabase Studio. This is a build-order choice, not a product decision.
- Dropped: E02-REQ-11 to E02-REQ-17 with story 2.2, and this epic (2026-12-25). V1 serves the learner. The admin lesson form and uploads move to the next initiative.
- Dropped: E02-REQ-01 to E02-REQ-10 with story 2.1 (2026-12-21). ADR-0019 is rejected; the seed story 3.3 supplies MVP content.
