---
title: 'TEA Test Design → BMAD Handoff Document'
version: '1.0'
workflowType: 'testarch-test-design-handoff'
inputDocuments:
  - _bmad-output/test-artifacts/test-design/test-design-architecture.md
  - _bmad-output/test-artifacts/test-design/test-design-qa.md
sourceWorkflow: 'testarch-test-design'
generatedBy: 'TEA Master Test Architect'
generatedAt: '2026-12-21'
projectName: 'onda'
---

# TEA → BMAD Integration Handoff

> **Build note, 2026-12-21.** ADR-0019 was rejected. Entering content in Supabase Studio is only a shortcut for the first runnable version. Rules that this document derives from ADR-0019 are out of scope: database enforcement for every role, tests on a privileged connection, and the publication function's rule-by-rule checks. They return with the lesson form.

## Purpose

Carries the risks, gates and acceptance criteria of the system test design into the v0.1 first-release stories. Each criterion below becomes one red-mode test in `bmad-tea-automate`.

## TEA Artifacts Inventory

| Artifact | Path | BMAD Integration Point |
| -------- | ---- | ---------------------- |
| Test Design (architecture) | `_bmad-output/test-artifacts/test-design/test-design-architecture.md` | Blockers B-1 to B-4, risk register, epic quality gates |
| Test Design (QA) | `_bmad-output/test-artifacts/test-design/test-design-qa.md` | Scenarios, entry and exit criteria, traceability |
| Risk Assessment | (embedded in architecture doc) | Story priority |
| Coverage Strategy | (embedded in QA doc) | Story test requirements |

## Epic-Level Integration Guidance

### Risk References

| Epic | P0/P1 risks |
| --- | --- |
| E08 Account access | R-003 (6), R-017 (6), R-005 (3), R-018 (3), R-019 (4) |
| E02 Lesson data (Studio-entered) | R-007 (4), R-010 (6, keys table) |
| E03 Publication | R-002 (6), R-015 (6), R-016 (4) |
| E01 Learning | R-001 (6), R-010 (6, scoring), R-008 (4), R-011 (4), R-012 (4), R-014 (4), R-024 (4) |
| Release | R-009 (4) |

### Quality Gates

- **All epics:** B-2 decided before the first red test. Red and green as defined in the QA doc's Entry and Exit Criteria.
- **E08:** Harness and catalog test (P0-006) land in the first story. P0-003 passes before any lesson table ships.
- **E02 and E03:** B-4 decided. P0-002 and P1-001 pass with A, SR and PG callers.
- **E01:** B-1 and B-3 decided. P0-001, P0-005 pass before the learning screens merge.
- **Release:** P0 100%, P1 ≥95% triaged, browser band on Cloud and self-hosted, manual gates signed.

## Story-Level Integration Guidance

### P0/P1 Test Scenarios → Story Acceptance Criteria

Callers: A admin, M member, M2 another member, S suspended, R removed, X signed out, SR service client, PG Studio's `postgres` role.

**E08 Account access**

- P0-003 (R-003): When an admin's `is_admin` flag is cleared, the database shall refuse that admin's next draft write made in the same session.
- P0-003 (R-003): When an admin's `is_admin` flag is cleared, the database shall still return published lessons to that member in the same session.
- P0-003 (R-003): When a member is suspended, the database shall return no row from any table to a read made with that member's existing session.
- P0-003 (R-003): When a member is soft-deleted, the database shall return no row from any table to a read made with that member's existing session.
- P0-003 (R-003): When a suspended member is reactivated, the database shall return permitted rows to that member again.
- P0-003 (R-003): If a non-active member signs in, then the sign-in action shall sign that member out.
- P0-003 (R-003): The API shall refuse a call to a `private` helper function.
- P0-004 (R-005): If M, S, R or X writes a lesson, part or course table, then the database shall refuse the write.
- P0-004 (R-005): If M, S, R or X reads a draft lesson, its parts or a draft course, then the database shall return no row.
- P0-004 (R-005): If M, S, R or X calls the publish or delete function, then the function shall refuse.
- P0-004 (R-005): If a member updates their own `is_admin` or `status`, then the database shall refuse the update.
- P0-004 (R-005): If a member updates another member's names, then the database shall refuse the update.
- P0-006 (R-017): The catalog test shall fail when a `public` table lacks enabled and forced RLS.
- P0-006 (R-017): The catalog test shall fail when `anon` holds a grant on any Onda table or function.
- P0-006 (R-017): The catalog test shall fail when a table with a policy has no integration test file.
- P1-009 (R-018): When the Auth Admin API creates a user, the database shall add a `members` row with status `active` and no admin right.
- P1-009 (R-018): If an Auth user with a `members` row is deleted, then the database shall refuse the deletion.
- P1-010 (R-019): If code outside `server/privileged/` imports the service client, then lint shall fail.
- P1-010 (R-019): If code outside the video component imports react-player, then lint shall fail.
- P1-014: When a member updates their own `display_name`, `nickname` or `locale`, the database shall store the change.
- P1-014: If a member reads another member's row, then the database shall return no row.
- P1-020: When a member signs in, sets a new password and opens a lesson, Onda shall play the linked video and open the first quiz question when it ends.

**E02 Lesson data**

- P0-005 (R-010): If M, M2, S, R or X reads `quiz_question_keys`, then the database shall return no row.
- P0-005 (R-010): If a member writes `quiz_question_keys`, then the database shall refuse the write.
- P0-005 (R-010): The question content returned to a member shall contain only `prompt` and `choices`.
- P1-002 (R-007): When PG swaps two activity positions in one transaction, the database shall keep both activity ids.
- P1-002 (R-007): When a draft is reordered, each question shall keep its content, key and explanations.
- P1-012: When A, SR or PG changes a lesson or one of its parts, the database shall raise the lesson version by one.
- P1-015: The URL classifier shall accept one URL each from YouTube, Vimeo, direct MP4 and on-demand HLS.
- P1-015: If the input is embed code, an `http:` URL, an unsupported host or a live stream, then the classifier shall reject it.
- P1-016: If content fails its kind schema, then validation shall refuse it.
- P1-017: If PG writes a lesson part that breaks a constraint on its data-model page, then the database shall refuse the write.
- P1-017: While a lesson is a draft, the database shall accept incomplete content.

**E03 Publication**

- P0-002 (R-002): If A, SR or PG changes a published lesson's content, then the database shall refuse the change.
- P0-002 (R-002): If A, SR or PG inserts, updates or deletes an activity, question or key of a published lesson, then the database shall refuse the change.
- P0-002 (R-002): If A, SR or PG edits `status` directly, then the database shall refuse the edit.
- P0-002 (R-002): When the delete function runs on a published lesson, the database shall change only the soft-delete trio.
- P1-001 (R-015): If a lesson breaks a publication rule, then the publish function shall refuse with that rule's SQLSTATE and name. (One criterion per rule: blank title; blank goal; no Video; no Quiz; Video without link; non-HTTPS link; provider outside the allow-list; Quiz without question; fewer than two choices; question without key; correct choice not among choices; choice without explanation; invalid question content; invalid activity content.)
- P1-001 (R-015): When a lesson meets every rule, the publish function shall set `status` to `published` and set `published_at`.
- P1-001 (R-015): When a lesson is published, the database shall return it to members.
- P1-008 (R-016): When a lesson is soft-deleted, the database shall return no row of the lesson or its parts to members or admins.
- P1-008 (R-016): When a lesson is soft-deleted, the database shall still return the learner's own attempts and progress for it.
- P1-008 (R-016): If an admin hard-deletes a lesson, then the database shall refuse.
- P1-008 (R-016): When a course is soft-deleted, the database shall hide the course and keep its lessons readable.
- P1-011 (R-024): While a lesson is a draft, the course list shall omit it, even inside a published course.
- P1-011 (R-024): While a course is a draft, the database shall return no course, lecture or placement row to members.
- P1-013: When an admin changes a published course's lectures or placements, the database shall accept the change.
- P1-013: If a placement repeats a lesson within one course, then the database shall refuse it.

**E01 Learning**

- P0-001 (R-001): The database shall return a member's own attempts and progress to that member.
- P0-001 (R-001): If an admin or another member reads a member's attempts or progress, then the database shall return no row.
- P0-001 (R-001): The telemetry function shall return counts and no member identifier.
- P0-005 (R-010): When a learner submits choice c, the scoring response shall carry the explanation for c only.
- P1-003 (R-008): When a linked video plays to its end, the learning screen shall move focus to the first quiz question.
- P1-003 (R-008): While a video plays, the learning screen shall show the manual quiz action.
- P1-004 (R-009): The browser band shall pass on a Cloud project and on a self-hosted stack.
- P1-005 (R-011): When a request names another member, the server shall store the attempt for the session member.
- P1-005 (R-011): If a member inserts into `question_attempts` or `activity_progress`, then the database shall refuse.
- P1-005 (R-011): If M, A, SR or PG updates or deletes an attempt or a progress row, then the database shall refuse.
- P1-006 (R-012): When the same attempt id is submitted twice, the server shall store one attempt and return the same result both times.
- P1-006 (R-012): When a video completion is reported twice, the server shall store one progress row.
- P1-007 (R-014): If a response names a choice of another question, then scoring shall return `invalid` and store nothing.
- P1-018: When a video ends, the server shall store progress and no score.
- P1-018: When a member has answered as many different questions as a quiz asks, the server shall count the quiz complete.
- P1-018: The resume position shall be the activity after the furthest completed one.
- P1-019: When an admin answers a question in a draft preview, the server shall return the result and store no attempt and no progress.
- P1-021: When a learner checks a wrong choice, the screen shall show that choice's explanation and a Retry action.
- P1-022: When a learner signs back in after the second video, Onda shall resume at activity 3.
- P1-023: When a learner returns, Onda shall show saved progress and let them retry a question before replaying the video.
- P1-024: When a learner opens a lesson, Onda shall show who can see their progress, including the operator's database access.
- P1-025: When an admin right is revoked, the next draft preview shall show the access-lost state.
- P1-025: When a member is suspended, the next request shall sign the member out.
- P1-026: The lesson list shall show published courses with lectures and lessons in order, and unplaced lessons in their own list.
- P1-027: When an admin opens a draft, the learning screens shall score answers and show no saved progress afterwards.

### Data-TestId Requirements

Prefer role and label locators; they also check accessibility. Add `data-testid` only where no accessible name exists:

- `video-player` on the player wrapper
- `progress-bar` on the compact progress bar
- `lesson-list-unplaced` on the list of lessons outside any course

## Risk-to-Story Mapping

| Risk ID | Category | P×I | Recommended Story/Epic | Test Level |
| ------- | -------- | --- | ---------------------- | ---------- |
| R-001 | SEC | 2×3 | E01 learning records | Integration |
| R-002 | DATA | 2×3 | E03 lock triggers | Integration |
| R-003 | SEC | 2×3 | E08 member rights | Integration |
| R-005 | SEC | 1×3 | E08 rights, E03 functions | Integration |
| R-007 | DATA | 2×2 | E02 lesson tables | Integration |
| R-008 | TECH | 2×2 | E01 video screen | E2E |
| R-009 | OPS | 2×2 | Release | E2E |
| R-010 | SEC | 2×3 | E02 keys table, E01 scoring | Integration |
| R-011 | SEC | 2×2 | E01 learning records | Integration |
| R-012 | DATA | 2×2 | E01 scoring | Integration |
| R-014 | BUS | 2×2 | E01 scoring | Integration |
| R-015 | BUS | 3×2 | E03 publish function | Integration |
| R-016 | BUS | 2×2 | E03 delete function | Integration |
| R-017 | SEC | 2×3 | E08 first story | Integration |
| R-018 | DATA | 1×3 | E08 member rights | Integration |
| R-019 | SEC | 2×2 | E08 first story | Unit |
| R-020 | PERF | 1×2 | E08 member rights | Integration |
| R-021 | TECH | 1×2 | E08 sign-in | Unit |
| R-022 | BUS | 1×2 | E01 quiz screen | Unit |
| R-024 | SEC | 2×2 | E01 lesson list | Integration |
| R-004, R-006, R-013, R-023 | Deferred | - | Lesson form and uploads | Integration |

## Recommended BMAD → TEA Workflow Sequence

1. **TEA Test Design** (`TD`) → this handoff
2. **BMAD ticket slicing** → embeds these criteria in stories
3. **TEA Framework** → harness in the first E08 story
4. **TEA Automate, red mode** → failing tests per story
5. **BMAD Build** → turns them green
6. **TEA Trace** (`TR`) → checks Appendix C of the QA doc

## Phase Transition Quality Gates

| From Phase | To Phase | Gate Criteria |
| ---------- | -------- | ------------- |
| Test Design | Story slicing | B-1 to B-4 decided; all high risks have a mitigation |
| Story slicing | Red mode | Each story lists its criteria from this handoff |
| Red mode | Build | Failing tests exist for all P0/P1 criteria of the story, failing at a behavior assertion |
| Build | Next story | Story green; full unit and integration bands green |
| Last story | Release | Trace shows ≥80% of P0/P1 requirements covered and 100% of release-check denials in scope |
