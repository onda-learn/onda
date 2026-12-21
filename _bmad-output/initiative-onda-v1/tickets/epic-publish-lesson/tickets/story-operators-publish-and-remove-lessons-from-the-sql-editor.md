---
id: 1
type: story
title: "Operators publish and remove lessons from the SQL editor"
parent: epic-publish-lesson
covers: [E03-REQ-01, E03-REQ-02, E03-REQ-03, E03-REQ-04, E03-REQ-05, E03-REQ-06, E03-REQ-07, E03-REQ-08, E03-REQ-09, E03-REQ-10, E03-REQ-11, E03-REQ-12]
okrs: [OKR-3]
invariants: [INV-2, INV-4]
context:
  - docs/features/lesson-publication.md
  - docs/features/courses.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/adr/0016-json-for-kind-content.md
  - docs/adr/0017-soft-delete.md
  - docs/adr/0019-studio-authoring.md
  - docs/data-models/public/lessons.md
  - docs/data-models/public/courses.md
  - docs/data-models/public/lectures.md
  - docs/data-models/public/lecture-lessons.md
  - docs/development-guide/implementation-rules.md
after: []
refined: true
hitl: false
risk: high
---

# Operators publish and remove lessons from the SQL editor

## Description

A publish function checks every publication rule and either publishes the lesson or names each unmet rule. A delete function soft-deletes a draft or a published lesson. The seed publishes the two sample lessons and places one in a published course lecture, so the learner story has real content.

## Requirements

- **E03-REQ-01.1 — Lesson rules:** The publish function shall require a non-blank title, one goal, at least one Video and at least one Quiz.
- **E03-REQ-01.2 — Part rules:** The publish function shall require a source per Video, a question per Quiz, two or more choices and one correct choice per question.
- **E03-REQ-01.3 — Explanations:** The publish function shall require an explanation for every choice of every question.
- **E03-REQ-01.4 — Shapes:** The publish function shall recheck every activity, question and key against its ADR-0016 shape.
- **E03-REQ-01.5 — Links:** The publish function shall recheck every video link against the ADR-0013 allow-list.
- **E03-REQ-02.1 (OKR-3) — Published:** WHEN every rule passes, the publish function shall set `status` to `published` and `published_at` to the current time.
- **E03-REQ-03.1 — Publisher:** The publish function shall set `published_by` to the calling admin, or `NULL` when called from Studio.
- **E03-REQ-04.1 — Every unmet rule:** IF rules fail, THEN the publish function shall change nothing and return every unmet rule, not only the first.
- **E03-REQ-04.2 — Already published:** IF the lesson is already published or deleted, THEN the publish function shall refuse with that reason.
- **E03-REQ-05.1 — Callers:** IF the caller is neither an active admin nor the Studio database role, THEN the publish and delete functions shall refuse.
- **E03-REQ-06.1 — Status path:** The publish function shall be the only path that sets `status` to `published`.
- **E03-REQ-07.1 — Lock after publish:** WHEN a lesson is published, every later change to it or its parts shall be refused, except the soft-delete trio.
- **E03-REQ-08.1 — Delete:** WHEN an allowed caller runs the delete function, it shall set the soft-delete trio of a draft or a published lesson.
- **E03-REQ-09.1 — Hidden:** WHEN a lesson is deleted, the database shall return no row of it to members or admins.
- **E03-REQ-09.2 — Records kept:** WHEN a lesson is deleted, the database shall keep its attempts and progress.
- **E03-REQ-10.1 — Member view:** WHEN a lesson is published, an active member shall read the lesson, activities and questions, but no key or source.
- **E03-REQ-11.1 — No sources:** The publish function shall publish a valid lesson that has no lesson sources, with no AI key configured.
- **E03-REQ-12.1 — Samples published:** The seed shall publish both sample lessons through the publish function.
- **E03-REQ-12.2 — Sample course:** The seed shall create one published course with one lecture that holds the first sample lesson.

## Invariants & Boundaries

- Binding invariants: `INV-2` (independent access): every active member reads every published lesson without enrollment. `INV-4` (publication authority).
- Must not change: the database rules of 8.4; this story calls them, it does not redefine them.
- Must not add: a preview, publish or delete screen (cut).

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist; `bmad-build` then turns them green.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E03-REQ-01.1 to 01.4, 04.1 | Draft with blank goal, a Quiz with no question, a question with one choice and a choice with no explanation | Refused; all four rules named; lesson unchanged | Integration — `npm run test:integration` |
| E03-REQ-02.1, 03.1 | Admin session publishes a valid draft | `published`; `published_at` set; `published_by` is the admin | Integration (release check 4 publish part) |
| E03-REQ-03.1 | Privileged connection publishes | `published_by` is `NULL` | Integration |
| E03-REQ-04.2 | Publish twice | Second call refused with the reason | Integration |
| E03-REQ-01.5 | Draft whose link was edited in Studio to an unsupported host | Refused naming the activity | Integration |
| E03-REQ-06.1 | Privileged connection sets `status` directly | Refused | Integration |
| E03-REQ-05.1 | Member session calls publish | `forbidden`; lesson stays draft | Integration (release check 2: members cannot publish) |
| E03-REQ-07.1 | Admin session and privileged connection edit a published question after publish | Refused; content unchanged | Integration (release check 8) |
| E03-REQ-08.1, 09.1 | Delete a published lesson with a member's attempts | Lesson unreadable; attempts remain | Integration |
| E03-REQ-10.1 | Member reads a published lesson's keys and notes | No row | Integration (release check 7) |
| E03-REQ-11.1 | Valid lesson without sources, no AI env | Published | Integration (release check 6 last part) |
| E03-REQ-12.1, 12.2 | `npx supabase db reset` | Two published lessons; one course, one lecture, one placed lesson | Integration |

Verify: After `npx supabase db reset`, call the publish function on a broken draft from the Studio SQL editor and read every unmet rule; then publish a valid one and see it in a select.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-publish-lesson/epic-publish-lesson.md, section Requirements
- feature — docs/features/lesson-publication.md, section From draft to published lesson
- feature — docs/features/courses.md
- adr — docs/adr/0012-lesson-version-and-lock.md
- adr — docs/adr/0017-soft-delete.md
- adr — docs/adr/0019-studio-authoring.md
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): Story 8.4 ships the publish function's shell and status guard; this story adds the publication rules to it.
- Decision (2026-12-21): Publication and deletion are Postgres functions callable from the Studio SQL editor (scope change).
- Docs sync: mark `docs/features/lesson-publication.md` and `docs/workflows/publish-lesson.md` `Built` for the function path, noting the cut screens.
- Release checks: integration parts of checks 2 (publish refusal), 4 (publish), 6 (no sources), 7 (keys and notes) and 8 (lock).
- Dropped: 2026-12-21. ADR-0019 is rejected; the seed story 3.3 replaces this work for the MVP.
