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

Onda V1 serves the learner. An invited member signs in, learns short lessons on a phone, returns to review and practices with a companion. Any member turns what they know into a lesson and shares it by link. The [PRD](prd-onda-v1/prd-onda-v1.md) holds the rules.

V1 ships the rules and the data for courses, publication and review. The screens for admins and course owners that are not built move to the next initiative.

## Outcome

An invited member signs in on a phone, learns a lesson with server-scored feedback and returns later to review. A member shares a lesson of their own, and a colleague learns it by its link the same day.

## OKRs

No baseline or band is set yet (OQ-1). v0.1 uses the nine release checks instead.

| ID | Measure | Baseline | Passable | Good | Excellent | How Measured | Owning Children |
| --- | --- | --- | --- | --- | --- | --- | --- |
| OKR-1 | Voluntary return | None | Open (OQ-1) | Open | Open | Members who try a lesson and practice again on another day; counts only, through one SQL function | E01, E04, E05, E06, E09, E10 |
| OKR-2 | Voluntary contribution | None | Open (OQ-1) | Open | Open | Returning learners who propose a lesson; measured once member authoring exists | E03, E11 |
| OKR-3 | Time to share | None | Open (OQ-1) | Open | Open | Stopwatch from a ready video and quiz notes to a published lesson, with `created_at` and `published_at` | E03, E11 |
| OKR-4 | Independent application | None | Open (OQ-1) | Open | Open | Manual follow-up a week later, without AI, against a predefined example | E01, E04, E09 |
| OKR-5 | Account access | None | Open (OQ-1) | Open | Open | Manual invitation, sign-in and recovery test with a learner outside the project team | E08 |

## Capabilities

| ID | Capability / Workstream | Owning Children | OKRs Moved |
| --- | --- | --- | --- |
| CAP-1 | Independent learning | E01 | OKR-1, OKR-4 |
| CAP-2 | Lesson creation. Next initiative | E02 | OKR-2, OKR-3 |
| CAP-3 | Controlled publication. Rules in V1, screens in the next initiative | E03 | OKR-2, OKR-3 |
| CAP-4 | Personalized practice | E04 | OKR-1, OKR-4 |
| CAP-5 | Course navigation | E05 | OKR-1 |
| CAP-6 | Learning rewards | E06 | OKR-1 |
| CAP-7 | My Ocean | E06 | OKR-1 |
| CAP-8 | Course assembly. Next initiative | E07 | OKR-3 |
| CAP-9 | Account access | E08 | OKR-5 |
| CAP-10 | Daily review | E09 | OKR-1, OKR-4 |
| CAP-11 | Lasting companion | E10 | OKR-1 |
| CAP-12 | Member lessons | E11 | OKR-2, OKR-3 |
| CAP-13 | Installation and upgrades | E12 | — |
| CAP-14 | Course audience. Rules in V1, management screens in the next initiative | E13 | OKR-1 |
| E01 | Watch, practice and review | epic-watch-practice-review | OKR-1, OKR-4 |
| E02 | Submit a video lesson. Next initiative | epic-submit-video-lesson | OKR-2, OKR-3 |
| E03 | Publish a lesson | epic-publish-lesson | OKR-2, OKR-3 |
| E04 | Practice with a companion | epic-practice-with-companion | OKR-1, OKR-4 |
| E05 | Find your place in a course | epic-find-place-in-course | OKR-1 |
| E06 | Grow My Ocean | epic-grow-my-ocean | OKR-1 |
| E07 | Assemble existing lessons later. Next initiative | epic-assemble-lessons | OKR-3 |
| E08 | Connect invited members | epic-connect-invited-members | OKR-5 |
| E09 | Review every day | epic-review-every-day | OKR-1, OKR-4 |
| E10 | Keep one companion | epic-keep-one-companion | OKR-1 |
| E11 | Share what you know | epic-share-what-you-know | OKR-2, OKR-3 |
| E12 | Install and upgrade | epic-install-and-upgrade | — |
| E13 | See my courses | epic-see-my-courses | OKR-1 |

## Invariants

- **INV-1 — Voluntary learning:** Onda shall let a member stop learning without an overdue obligation.
- **INV-2 — Independent access:** Onda shall let a member open any permitted lesson without course enrollment.
- **INV-3 — Open contribution:** Onda shall let every member propose a lesson for publication.
- **INV-4 — Publication authority:** IF a member lacks publication permission, THEN Onda shall reject publication by that member. Sharing an unreviewed lesson by link is not publication.
- **INV-5 — Private conversations:** Onda shall keep each member's companion conversations private from other members, including managers.
- **INV-6 — Visible audience:** Onda shall show members who can see their learning progress.
- **INV-7 — AI access:** Onda shall restrict each AI action to the requesting member's permissions.
- **INV-8 — Answer scoring:** The server shall score submitted answers.
- **INV-9 — Human approval:** Onda shall require an authorized person's approval before an agent publishes content.
- **INV-10 — Course reuse:** Onda shall preserve the original lesson when an author rearranges its position in a course.

## Done when

- MVP "Onda runs": a real person signs in on a phone, takes a seeded lesson with server scoring and explanations, leaves, resumes at the right activity and reviews (story 1.1).
- Release checks 3, 5 and 9 pass in full at the MVP boundary; the parts of checks 1, 2, 4, 6, 7 and 8 that need admin screens or uploads are deferred to the stories named in the epics.
- The integration band covers every denial in the release checks, for the six ADR-0018 callers; the browser band covers each happy path at a phone viewport (ADR-0018).
- Onda runs at a public URL on one Supabase Cloud project and one app host (story 1.2).
- Each supported link source plays to its end and opens the next quiz on pilot phones (OQ-3), recorded in the spike's findings.

## Boundaries

- Next initiative: the admin lesson form and uploads (E02).
- Next initiative: the preview, publish and delete screens (E03).
- Next initiative: the course editor (E07).
- Next initiative: screens to create a course, change its members or audience, feature it and disable it (E13 keeps the rules).
- Non-goal: a member directory, admin screens for members, groups or a separate publisher role.
- Non-goal: mandatory assignments, deadlines and required completion (INV-1).
- Touch point: starter courses — the operator loads them; no member builds a course in Onda in V1; owner: E03.
- Touch point: Supabase Studio — the operator manages accounts and admin rights; owner: E08.
- Touch point: Supabase Auth — identity, sessions and email links; owner: E08.

## References

- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section v0.1 release checks
- prd — _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md, section Epic map
- companion — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
- companion — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/model-map-onda-v1.md
- companion — _bmad-output/initiative-onda-v1/ux-quick-onda/ux-quick-onda.md
- companion — _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
- adr — docs/adr/README.md
- convention — docs/development-guide/implementation-rules.md
- feature — docs/features/courses.md
- data-model — docs/data-models/public/README.md
- feature — docs/features/README.md
- workflow — docs/workflows/README.md

## Notes

- Decision (2026-12-21): Adopted the draft PRD and the draft quick UX at the maintainer's request. The PRD's v0.1 scope is approved. The UX's open question on illustration frequency does not block v0.1.
- MVP shortcut: content comes from the seed script or from hand edits in Supabase Studio. This is a build-order choice, not a product decision.
- Decision (2026-12-21): ADR-0019 (Studio authoring) is rejected. The server validates publication (ADR-0012) and content (ADR-0016); RLS and server code enforce the rules.
- Decision (2026-12-21): Courses, lectures and lesson placement ship at the data layer (`docs/features/courses.md`). Learners see published lessons grouped by course and lecture in a plain list. CAP-5 and CAP-8 stay stubbed for maps, enrollment and assembly screens.
- Decision (2026-12-21): Build order is a walking skeleton ending at the MVP boundary "Onda runs" (story 1.1): scaffold, mock studio, spike, schema, sign-in, seed content, learner flow. Then deploy, email invitation and recovery, and uploads. This replaces the spine's line "E08, then E02, E03 and E01".
- Decision (2026-12-21): Every story is built test-first. A UI story's mock exists in `/studio` first. `bmad-tea-automate` in red mode then writes the failing acceptance tests and an ATDD checklist. `bmad-build` turns them green.
- Decision (2026-12-21): Every story cites `docs/development-guide/implementation-rules.md` for code conventions.
- Decision (2026-12-21): The maintainer asked for a scaffold story, a mock-studio story, a schema story and one spike in the opening epic. These override the default of folding setup into the first journey story.
- Assumption: Epic ids in `tickets.toml` reuse the PRD epic number, so `8.4` reads as E08 story 4.
- pnpm is the package manager ([ADR-0042](../../docs/adr/0042-pnpm.md)). Scripts `lint`, `typecheck`, `test:unit`, `test:integration` and `test:e2e` name the ADR-0018 bands.
- Decision (2026-12-25): The maintainer set the V1 scope. In: the learner journey from sign-in to learning, and a member who creates a lesson and shares it. Out, to the next initiative: every admin or owner screen that is not built. Built code, tables and rules stay in V1.
- Decision (2026-12-25): E02 and E07 leave V1. Story 2.2 is dropped. The unsliced screens of E03 leave with them. E05 no longer waits on E07, because starter courses come from the operator's load.
- Decision (2026-12-25): The admin's review of shared lessons (11.6) stays in V1. It is built.
- Parked: CAP-2, CAP-8, E02 and E07. They move to the next initiative (2026-12-25).
- Source conflict: The PRD sets v0.1 as E08, E02, E03 and E01 with an admin lesson form, and plans v0.2 to v0.6. The 2026-12-25 decision replaces that plan. The PRD is not updated yet. Owner: product manager.
- Source conflict: Epics E10 to E13 show no build status on the board, yet the code holds lesson sharing, lesson review, course audience and course covers. Owner: product owner with the maintainer.
- Open question: OKR-3 times an admin from a ready video to a published lesson. Who is timed in V1, now that the admin form left? Owner: product manager.
- Open question: Which checks prove V1 is done? `Done when` still holds the v0.1 checks. Owner: product manager.
- Decision (2026-12-25): Sign-up by company email joins V1, under E08. A person whose email domain is on the organization's list creates their own account. An organization can list several domains. The rules are not written yet.
- Source conflict: The PRD and `docs/features/account-access.md` state that public signup is disabled. The 2026-12-25 decision opens sign-up for listed domains. Neither page is updated yet. Owner: product manager.
- Decision (2026-12-25): Sign-up rules. The operator enters the domain list in Supabase Studio; Onda has no screen for it. Sign-up works with both sign-in methods. With codes, the emailed code proves the address. With passwords, the person confirms the address from an email before the account works. Removing a domain leaves existing accounts unchanged; closing an account is a later admin function.
- Decision (2026-12-25): Invitation stays. The operator invites a person whose address is outside the listed domains.
- Open question: OQ-1 pilot criteria. Who judges outcomes, and which baselines and bands guide releases after v0.1? Owner: product owner after the first pilot.
