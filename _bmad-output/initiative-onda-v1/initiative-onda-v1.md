---
type: initiative
title: Onda V1
parent: none
okrs: [OKR-1, OKR-2, OKR-3, OKR-4, OKR-5]
sources:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
companions:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/model-map-onda-v1.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
risk: high
---

# Onda V1

## Description

Onda V1 lets invited members learn from short lessons on a phone. In v0.1, admins author and publish those lessons in Supabase Studio. The [PRD](prd-onda-v1/prd-onda-v1.md) approves v0.1: account access (E08), the lesson form (E02), direct publication (E03) and standalone learning (E01). The other epics stay stubbed until the pilot is observed.

## Outcome

An invited member opens a published lesson on a phone, practices with server-scored feedback and returns later to review, while an admin authors and publishes that lesson in Studio.

## OKRs

No baseline or band is set yet (OQ-1). v0.1 uses the nine release checks instead.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Voluntary return | None | Open (OQ-1) | Open | Open | Members who try a lesson and practice again on another day; counts only, through one SQL function | E01, E04, E05, E06 |
| OKR-2 | Voluntary contribution | None | Open (OQ-1) | Open | Open | Returning learners who propose a lesson; measured once member authoring exists | E02, E03 |
| OKR-3 | Time to share | None | Open (OQ-1) | Open | Open | Stopwatch from a ready video and quiz notes to a published lesson, with `created_at` and `published_at` | E02, E03, E07 |
| OKR-4 | Independent application | None | Open (OQ-1) | Open | Open | Manual follow-up a week later, without AI, against a predefined example | E01, E04 |
| OKR-5 | Account access | None | Open (OQ-1) | Open | Open | Manual invitation, sign-in and recovery test with a learner outside the project team | E08 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Independent learning: follow activities in order, server-scored feedback, saved progress and review | E01 | OKR-1, OKR-4 |
| CAP-2 | Lesson creation: one form for videos, manual quizzes and lesson sources | E02 | OKR-2, OKR-3 |
| CAP-3 | Controlled publication: an admin publishes a reviewed draft and it locks | E03 | OKR-2, OKR-3 |
| CAP-4 | Personalized practice with a companion | E04 | OKR-1, OKR-4 |
| CAP-5 | Course navigation on a themed map | E05 | OKR-1 |
| CAP-6 | Learning rewards | E06 | OKR-1 |
| CAP-7 | My Ocean | E06 | OKR-1 |
| CAP-8 | Course assembly from existing lessons | E07 | OKR-3 |
| CAP-9 | Account access: invitation, sign-in, recovery and rights read from Postgres | E08 | OKR-5 |
| E01 | Watch, practice and review | epic-watch-practice-review | OKR-1, OKR-4 |
| E02 | Submit a video lesson | epic-submit-video-lesson | OKR-2, OKR-3 |
| E03 | Publish a lesson | epic-publish-lesson | OKR-2, OKR-3 |
| E04 | Practice with a companion | epic-practice-with-companion | OKR-1, OKR-4 |
| E05 | Find your place in a course | epic-find-place-in-course | OKR-1 |
| E06 | Grow My Ocean | epic-grow-my-ocean | OKR-1 |
| E07 | Assemble existing lessons later | epic-assemble-lessons | OKR-3 |
| E08 | Connect invited members | epic-connect-invited-members | OKR-5 |

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-3 — Open contribution:** WHERE member authoring is available, Onda shall let every member propose a lesson for publication.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member.
- **INV-5 — Private conversations:** Onda shall keep each member's companion conversations private from other members, including managers.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.
- **INV-8 — Answer scoring:** The server shall score submitted answers.
- **INV-9 — Human approval:** Onda shall require an authorized person's approval before an agent publishes content.
- **INV-10 — Course reuse:** Onda shall preserve the original lesson when an author rearranges its position in a course.

## Done when

- MVP "Onda runs": a real person signs in on a phone, takes a seeded lesson with server scoring and explanations, leaves, resumes at the right activity and reviews (story 1.1).
- Release checks 3, 5 and 9 pass in full at the MVP boundary; the parts of checks 1, 2, 4, 6, 7 and 8 that need cut admin screens or uploads are deferred to the stories named in the epics.
- The integration band covers every denial in the release checks, with member, admin and privileged connections; the browser band covers each happy path at a phone viewport (ADR-0018).
- Onda runs at a public URL on one Supabase Cloud project and one app host (story 1.2), and the operator guide works step by step in Studio (story 3.2).
- Each supported link source plays to its end and opens the next quiz on pilot phones (OQ-3), recorded in the spike's findings.

## Boundaries

- Non-goal: every admin screen in v0.1: lesson form, upload, lesson sources, preview, publish and delete screens. Admins and the operator author in Supabase Studio (ADR-0019).
- Non-goal: themed maps, enrollment, course quizzes, rewards, streaks, My Ocean, the AI companion and member proposals.
- Non-goal: a worker, queue, Realtime channel, vector index or AI call in v0.1 (ADR-0014).
- Non-goal: a member directory, admin screens for members, groups or a separate publisher role.
- Non-goal: mandatory assignments, deadlines and required completion (INV-1).
- Touch point: Supabase Studio — the operator authors lessons and courses, publishes through the SQL editor, and manages accounts and admin rights; owner: E03 guide (3.2), E08.
- Touch point: Supabase Auth — identity, sessions and email links; owner: E08.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section v0.1 release checks
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- companion — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
- companion — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/model-map-onda-v1.md
- companion — _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
- companion — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
- adr — docs/adr/README.md
- adr — docs/adr/0019-studio-authoring.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/courses.md
- data-model — docs/data-models/public/README.md
- feature — docs/features/README.md
- workflow — docs/workflows/README.md

## Notes

- Decision (2026-12-21): Adopted the draft PRD and the draft quick UX at the maintainer's request. The PRD's v0.1 scope is approved. The UX's open question on illustration frequency does not block v0.1.
- Decision (2026-12-21): Scope change from the maintainer. Every admin screen is cut from v0.1. Admins and the operator author content in Supabase Studio (`docs/adr/0019-studio-authoring.md`). E02 and E03 ship data-layer work only.
- Decision (2026-12-21): Courses, lectures and lesson placement ship at the data layer (`docs/features/courses.md`). Learners see published lessons grouped by course and lecture in a plain list. CAP-5 and CAP-8 stay stubbed for maps, enrollment and assembly screens.
- Decision (2026-12-21): Build order is a walking skeleton ending at the MVP boundary "Onda runs" (story 1.1): scaffold, mock studio, spike, schema, sign-in, lesson import, publish function, learner flow. Then deploy, operator guide, email invitation and recovery, and uploads. This replaces the spine's line "E08, then E02, E03 and E01".
- Decision (2026-12-21): Every story is built test-first. A UI story's mock exists in `/studio` first. `bmad-tea-automate` in red mode then writes the failing acceptance tests and an ATDD checklist. `bmad-build` turns them green.
- Decision (2026-12-21): Every story cites `docs/development-guide/implementation-rules.md` for code conventions.
- Decision (2026-12-21): The maintainer asked for a scaffold story, a mock-studio story, a schema story and one spike in the opening epic. These override the default of folding setup into the first journey story.
- Parked: OKR-2 voluntary contribution. No v0.1 epic moves it; measure it once member authoring ships (v0.6).
- Parked: Admin lesson form, upload screen, sources screen, preview, publish and delete screens. Cut from v0.1; release-check parts that need them stay untested until a later release slices them.
- Assumption: Epic ids in `tickets.toml` reuse the PRD epic number, so `8.4` reads as E08 story 4.
- Assumption: npm is the package manager. Scripts `lint`, `typecheck`, `test:unit`, `test:integration` and `test:e2e` name the ADR-0018 bands.
- Assumption: The import function classifies video links with the ADR-0013 allow-list, so a later lesson form calls the same server function.
- Open question: OQ-1 pilot criteria. Who judges outcomes, and which baselines and bands guide releases after v0.1? Owner: product owner after the first pilot.
