---
type: epic
title: Publish a lesson
parent: initiative-onda-v1
covers: [CAP-3, E03]
okrs: [OKR-3]
invariants: [INV-2, INV-4]
sources:
  - _bmad-output/initiative-onda-v1/initiative-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
refined: true
risk: medium
---

# Publish a lesson

## Description

An admin previews a draft in learner order, publishes it when every publication rule passes, and the lesson locks. The server validates publication (ADR-0012) and JSON content (ADR-0016); RLS permits changes only to drafts. In v0.1 this epic ships the first piece: a TypeScript publication validator and a seed script that loads valid sample lessons and a course. The preview, publish and delete screens are later work in this epic.

## Outcome

An admin releases a checked lesson to every active member (OKR-3), and no one can change it afterwards.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | Time to share | None | Open (OQ-1) | Open | Open | Stopwatch plus `published_at` minus `created_at` | 3 |

## Invariants

- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.

## Requirements

- **E03-REQ-15 — Publication validator:** The server validator shall check lesson data against every rule in the lesson publication feature and return each unmet rule.
- **E03-REQ-16 — Content shapes:** The server validator shall check each part against its ADR-0016 shape and each video link against the ADR-0013 allow-list.
- **E03-REQ-17 (OKR-3) — Seed lessons:** The seed script shall create two published lessons ordered Video, Quiz, Video, Quiz with YouTube links, and one draft.
- **E03-REQ-18 — Seed course:** The seed script shall create one published course with two lectures that place the published lessons.
- **E03-REQ-19 — Validate before insert:** IF seed lesson data fails the validator, THEN the seed script shall stop and insert no lesson.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **3** | Sample lessons and a course load from a seed script | E03-REQ-15 to E03-REQ-19 | INV-2, INV-4 | OKR-3 |

## Done when

- A fresh `supabase db reset` plus the seed yields two published lessons, one draft and one published course with two lectures.
- Unit tests prove the validator names each unmet publication rule.
- Next initiative: the preview, publish and delete screens pass release checks 1, 4, 6 and 8 in the browser band.

## Boundaries

- Next initiative: preview screen, publish screen with the server publication check and version (ADR-0012), lesson delete (ADR-0017).
- Non-goal: an approval queue, member proposals and revisions after publication (OQ-4).
- Touch point: tables and RLS; owner: epic-connect-invited-members (8.4).
- Touch point: seed accounts; owner: epic-connect-invited-members (8.5).

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Approved v0.1 rules
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-6)
- adr — docs/adr/0012-lesson-version-and-lock.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/lesson-publication.md
- feature — docs/features/courses.md
- workflow — docs/workflows/publish-lesson.md

## Notes

- MVP shortcut: content comes from the seed script or from hand edits in Supabase Studio. This is a build-order choice, not a product decision.
- Dropped: E03-REQ-01 to E03-REQ-14 with stories 3.1 and 3.2 (2026-12-21). ADR-0019 is rejected; publication returns to the server check of ADR-0012.
- Decision (2026-12-25): The preview, publish and delete screens move to the next initiative. V1 keeps the publication validator and the seed load (3.3).
