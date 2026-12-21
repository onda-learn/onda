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
risk: high
---

# Publish a lesson

## Description

In v0.1 an admin or the operator publishes and removes lessons by calling Postgres functions from the Studio SQL editor (ADR-0019). The publish function checks every publication rule and names each unmet one. The database then locks the lesson for every role. An operator guide explains the Studio steps after the MVP boundary.

## Outcome

An admin releases a checked lesson to every active member with one function call (OKR-3), and no one can change it afterwards.

## OKRs

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Stories |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-3 | Time to share | None | Open (OQ-1) | Open | Open | Stopwatch plus `published_at` minus `created_at` | 1 |

## Invariants

- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.

## Requirements

- **E03-REQ-01 — Publication rules:** WHEN the publish function runs, it shall check every rule in the lesson publication feature and every ADR-0016 shape.
- **E03-REQ-02 (OKR-3) — Publish:** WHEN every rule passes, the publish function shall set `status` to `published` and set `published_at`.
- **E03-REQ-03 — Publisher id:** The publish function shall set `published_by` to the calling admin, or leave it `NULL` from Studio.
- **E03-REQ-04 — Named refusal:** IF any publication rule fails, THEN the publish function shall change nothing and name each unmet rule.
- **E03-REQ-05 — Allowed callers:** IF the caller is neither an active admin nor the Studio database role, THEN the publish function shall refuse.
- **E03-REQ-06 — Status path:** IF a write sets `status` outside the publish function, THEN the database shall refuse it.
- **E03-REQ-07 — Lock:** IF any role changes a published lesson or its parts other than the soft-delete fields, THEN the database shall refuse it.
- **E03-REQ-08 — Delete:** WHEN an allowed caller runs the delete function on a draft or a published lesson, it shall set the soft-delete fields only.
- **E03-REQ-09 — Deleted hidden:** Onda shall hide a deleted lesson from admins and members and keep its attempts and progress.
- **E03-REQ-10 — Member view:** WHEN a lesson is published, Onda shall show it to every active member without its lesson sources.
- **E03-REQ-11 — No sources needed:** The publish function shall publish a lesson that has no lesson sources, with no AI provider configured.
- **E03-REQ-12 — Sample lessons:** The seed shall load and publish the two sample lessons and place one in a published course lecture.
- **E03-REQ-13 — Operator guide:** The operator guide shall give Studio steps to add, publish and remove a lesson and organize a course.
- **E03-REQ-14 — Account steps:** The operator guide shall give Studio steps to grant and revoke admin rights and to suspend and remove a member.

## Story Coverage Matrix

| Story | Chunky Vertical Slice | Requirements Covered | Binding Invariants | OKRs Moved |
| --- | --- | --- | --- | --- |
| **1** | Publish and delete functions and published sample lessons | E03-REQ-01 to E03-REQ-12 | INV-2, INV-4 | OKR-3 |
| **2** | Operator guide for Studio (after MVP) | E03-REQ-13, E03-REQ-14 | INV-4 | None |

## Done when

- Integration tests prove each unmet rule, the caller check, the status path and the lock for member, admin and privileged connections (checks 2, 8).
- A fresh `supabase db reset` yields two published sample lessons, one placed in a course lecture.
- A person outside the project follows the operator guide on the local stack and publishes, then removes, a lesson.
- `docs/features/lesson-publication.md` and `docs/workflows/publish-lesson.md` say `Built` for what shipped.

## Boundaries

- Non-goal: preview, publish and delete screens in v0.1 (cut; ADR-0019). An admin previews a draft in the learner screens (1.1).
- Non-goal: an approval queue, member proposals, audiences beyond all active members and revisions after publication (OQ-4).
- Touch point: drafts loaded from a document; owner: epic-submit-video-lesson (2.1).
- Touch point: database lock and status rules; owner: epic-connect-invited-members (8.4).

## References

- parent — _bmad-output/initiative-onda-v1/initiative-onda-v1.md, section Capabilities
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Approved v0.1 rules
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Invariants and decisions (AD-6)
- adr — docs/adr/0019-studio-authoring.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/lesson-publication.md
- feature — docs/features/courses.md
- workflow — docs/workflows/publish-lesson.md

## Notes

- Decision (2026-12-21): Scope change. Publication is a Postgres function callable from the Studio SQL editor. The database rules of story 8.4 enforce the lock; story 1 verifies them end to end with published content.
