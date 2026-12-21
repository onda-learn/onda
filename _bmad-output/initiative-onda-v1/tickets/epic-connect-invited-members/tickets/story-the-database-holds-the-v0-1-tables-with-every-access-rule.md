---
id: 4
type: story
title: "The database holds the v0.1 tables with every access rule"
parent: epic-connect-invited-members
covers: [E08-REQ-06, E08-REQ-07, E08-REQ-08, E08-REQ-09, E08-REQ-11]
okrs: []
invariants: [INV-6]
context:
  - docs/data-models/public/README.md
  - docs/data-models/public/members.md
  - docs/data-models/public/lessons.md
  - docs/data-models/public/lesson-activities.md
  - docs/data-models/public/quiz-questions.md
  - docs/data-models/public/quiz-question-keys.md
  - docs/data-models/public/lesson-sources.md
  - docs/data-models/public/files.md
  - docs/data-models/public/question-attempts.md
  - docs/data-models/public/activity-progress.md
  - docs/data-models/public/courses.md
  - docs/data-models/public/lectures.md
  - docs/data-models/public/lecture-lessons.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0017-soft-delete.md
  - docs/adr/0018-integration-tests.md
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: high
---

# The database holds the v0.1 tables with every access rule

## Description

Migrations create the nine v0.1 tables and the three course tables exactly as their data-model pages define, with the access helpers, the Auth-user trigger and the private buckets. Every later story reads and writes these rows; a later admin form writes the same rows.

## Requirements

- **E08-REQ-06.1 — Tables:** Migrations shall create every field, constraint and CRUD permission row on the twelve table pages listed in `context`.
- **E08-REQ-06.2 — RLS:** Each migration shall enable and force RLS on every table it creates and state each grant.
- **E08-REQ-06.3 — No anon:** The `anon` role shall hold no right on any Onda table.
- **E08-REQ-06.4 — Schemas:** Tables shall live in `public` and helper functions in `private`, with `search_path = ''`.
- **E08-REQ-06.5 — Migration path:** Each migration file shall come from `supabase migration new` and stay frozen once on `main`.
- **E08-REQ-07.1 — Active check:** The active helper shall return true only when the caller's `members` row has status `active` and is not deleted.
- **E08-REQ-07.2 — Admin check:** The admin helper shall return true only when the caller is active and `is_admin` is true.
- **E08-REQ-07.3 — Policy form:** Every policy shall call the helpers through `(select …)`, with no row column as an argument.
- **E08-REQ-08.1 — Trigger:** WHEN Supabase Auth creates a user, the database shall insert a `members` row with status `active` and `is_admin` false.
- **E08-REQ-08.2 — Auth delete refused:** IF someone deletes an Auth user who has a `members` row, THEN the database shall refuse it.
- **E08-REQ-06.6 — Draft-only writes:** IF an admin changes a published lesson or its parts other than the soft-delete trio, THEN RLS shall refuse it (ADR-0012, ADR-0017).
- **E08-REQ-06.7 — Member own row:** IF a member changes their own `status`, `is_admin` or soft-delete fields, THEN RLS shall refuse it.
- **E08-REQ-09.1 — Buckets:** Migrations shall create the private buckets for `video` and `source_document` files, with no storage policy.
- **E08-REQ-11.1 — Callers:** Each CRUD permission row shall have an integration test acting as admin, member, another member, suspended member, removed member and signed-out caller.
- **E08-REQ-11.3 — Test coverage gate:** IF a table has a policy and no integration test file, THEN CI shall fail.
- **E08-REQ-11.4 — Same token:** WHEN the operator suspends, removes or revokes admin rights, a repeated request with the same token shall get the new answer.

## Invariants & Boundaries

- Binding invariants: `INV-6` (visible audience): only the owner reads attempts and progress, no admin policy grants more.
- Must not change: the designed tables. A needed change goes through the `data-model-designer` skill and its page first.
- Must not add: a tenant identifier, a worker job or a storage policy.

## Verification

Build sequence: `bmad-tea-automate` in red mode writes the failing acceptance tests and an ATDD checklist for this story; `bmad-build` then turns them green. Every row below is the integration band: `npm run test:integration` on a fresh `supabase db reset`.

| Case / ID | Input / Condition | Expected Observable Output | Check Method |
| --- | --- | --- | --- |
| E08-REQ-06.1, 11.1 | Each CRUD row of each table, six callers | Allowed callers succeed; others get no row or a refusal | Integration |
| E08-REQ-06.3 | Anonymous key reads each table | No row, no write | Integration |
| E08-REQ-07.1, 11.4 | Member reads a published lesson, operator suspends, same token reads again | Second read returns no row | Integration (release check 9) |
| E08-REQ-07.1 | Same as above with soft delete of the member | Second read returns no row | Integration |
| E08-REQ-07.2, 11.4 | Admin writes a draft, `is_admin` set false, same token writes again | Second write refused; a published lesson still reads | Integration (release check 9) |
| E08-REQ-08.1 | Create an Auth user through the Admin API | A `members` row exists with defaults | Integration |
| E08-REQ-08.2 | Delete that Auth user | Refused | Integration |
| E08-REQ-09.1 | List buckets after reset | Both private buckets exist with no policy | Integration |
| E08-REQ-06.6 | Admin token updates the title of a published lesson, an activity and a key; then soft-deletes the lesson | Updates refused; soft delete succeeds | Integration (release check 8) |
| E08-REQ-06.7 | Member sets own `is_admin` true | Refused | Integration |
| INV-6 | Admin and another member read a member's attempts and progress | No row | Integration (release check 7) |
| — | Member reads `lesson_sources`, `quiz_question_keys` and `files` | No row | Integration (release checks 2, 7) |
| E08-REQ-11.3 | A policy table with no test file | CI fails | Unit — `npm run test:unit` |
| E08-REQ-06.2, 06.4 | Catalog query after reset | Every table has RLS forced; helpers live in `private` with empty `search_path` | Integration |
| E08-REQ-07.3 | Catalog query of policy text | Every helper call is wrapped in `select` and takes no column | Integration |
| E08-REQ-06.5 | Migration file names and `main` history | Created by `supabase migration new`; no edited file on `main` | Code review |

Verify: `npx supabase db reset && npm run test:integration` passes, and the report lists a test per table.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- data-model — docs/data-models/public/README.md, section Shared rules
- adr — docs/adr/0010-member-rights.md, section Decision
- adr — docs/adr/0011-database-clients.md, section Decision
- adr — docs/adr/0012-lesson-version-and-lock.md, section Decision
- adr — docs/adr/0017-soft-delete.md, section Decision
- adr — docs/adr/0018-integration-tests.md, section Decision
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Consistency conventions
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): Tests create published rows as fixtures through the service role, then act as each caller.
- Decision (2026-12-21): All twelve tables ship in this one story, because the helpers and tests span them.
- Docs sync: mark each table page and the `public` index `Built` in the same change (AGENTS.md).
- Release checks: integration denials for check 2 (draft sources), check 7 (sources and progress), check 8 (admin update after publication) and check 9 (revocation and suspension).
- High risk check beyond criteria: a reviewer runs the suite against the self-hosted stack from the spike once it exists.
