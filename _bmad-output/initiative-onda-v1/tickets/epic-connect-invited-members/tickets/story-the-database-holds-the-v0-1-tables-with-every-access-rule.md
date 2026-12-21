---
id: 4
type: story
title: "The database holds the v0.1 tables with every access rule"
parent: epic-connect-invited-members
covers: [E08-REQ-06, E08-REQ-07, E08-REQ-08, E08-REQ-09, E08-REQ-10, E08-REQ-11]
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
  - docs/adr/0019-studio-authoring.md
  - docs/adr/0018-integration-tests.md
  - docs/development-guide/implementation-rules.md
after: [1]
refined: true
hitl: false
risk: high
---

# The database holds the v0.1 tables with every access rule

## Description

Migrations create the nine v0.1 tables and the three course tables exactly as their data-model pages define, with the access helpers, the Auth-user trigger, the private buckets and the ADR-0019 database rules. Every later story reads and writes these rows; a later admin form writes the same rows.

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
- **E08-REQ-09.1 — Buckets:** Migrations shall create the private buckets for `video` and `source_document` files, with no storage policy.
- **E08-REQ-10.1 — Lock for every role:** IF any role changes a published lesson or its parts other than the soft-delete trio, THEN the database shall refuse it.
- **E08-REQ-10.2 — Status path:** IF a write sets `lessons.status` outside the publish function, THEN the database shall refuse it.
- **E08-REQ-10.7 — Publish shell:** This story shall create the publish function with its caller check and status change; story 3.1 adds the publication rules.
- **E08-REQ-10.3 — Published fields:** The database shall keep `published_at` set exactly when the lesson is published, and allow a `NULL` `published_by`.
- **E08-REQ-10.4 — Version:** WHEN any row of a draft lesson or its parts changes, the database shall raise the lesson's `version` by one.
- **E08-REQ-10.5 — Append-only records:** IF any role updates or deletes a `question_attempts` or `activity_progress` row, THEN the database shall refuse it.
- **E08-REQ-10.6 — Member own row:** IF a member changes their own `status`, `is_admin` or soft-delete fields, THEN the database shall refuse it.
- **E08-REQ-11.1 — Callers:** Each CRUD permission row shall have an integration test acting as admin, member, another member, suspended member, removed member and signed-out caller.
- **E08-REQ-11.2 — Privileged connection:** Each ADR-0019 rule shall have an integration test through a privileged connection, as Studio connects.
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
| E08-REQ-10.1, 11.2 | Privileged connection updates the title of a published lesson, an activity and a question key | Each refused; soft-delete trio update succeeds | Integration (release check 8) |
| E08-REQ-10.2 | Privileged connection sets `status` to `published` directly | Refused | Integration |
| E08-REQ-10.4 | Admin changes a draft activity position | Lesson `version` is one higher | Integration |
| E08-REQ-10.5 | Privileged connection updates and deletes an attempt and a progress row | Both refused | Integration |
| E08-REQ-10.6 | Member sets own `is_admin` true | Refused | Integration |
| INV-6 | Admin and another member read a member's attempts and progress | No row | Integration (release check 7) |
| — | Member reads `lesson_sources`, `quiz_question_keys` and `files` | No row | Integration (release checks 2, 7) |
| E08-REQ-11.3 | A policy table with no test file | CI fails | Unit — `npm run test:unit` |
| E08-REQ-06.2, 06.4 | Catalog query after reset | Every table has RLS forced; helpers live in `private` with empty `search_path` | Integration |
| E08-REQ-07.3 | Catalog query of policy text | Every helper call is wrapped in `select` and takes no column | Integration |
| E08-REQ-10.3, 10.7 | Publish shell from a privileged connection, then from an admin session | `published_at` set; `published_by` `NULL`, then the admin id | Integration |
| E08-REQ-06.5 | Migration file names and `main` history | Created by `supabase migration new`; no edited file on `main` | Code review |

Verify: `npx supabase db reset && npm run test:integration` passes, and the report lists a test per table and per ADR-0019 rule.

## References

- parent — _bmad-output/initiative-onda-v1/tickets/epic-connect-invited-members/epic-connect-invited-members.md, section Requirements
- data-model — docs/data-models/public/README.md, section Shared rules
- adr — docs/adr/0010-member-rights.md, section Decision
- adr — docs/adr/0011-database-clients.md, section Decision
- adr — docs/adr/0012-lesson-version-and-lock.md, section Decision
- adr — docs/adr/0017-soft-delete.md, section Decision
- adr — docs/adr/0019-studio-authoring.md
- adr — docs/adr/0018-integration-tests.md, section Decision
- architecture — _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md, section Consistency conventions
- convention — docs/development-guide/implementation-rules.md

## Notes

- Decision (2026-12-21): Lock and published-field tests publish through the shell of E08-REQ-10.7, so this story needs no content from 3.1.
- Decision (2026-12-21): All twelve tables ship in this one story, because the helpers and tests span them.
- Decision (2026-12-21): ADR-0019 rules hold for every role, because Studio connects with a role that bypasses RLS.
- Docs sync: mark each table page and the `public` index `Built` in the same change (AGENTS.md).
- Release checks: integration denials for check 2 (draft sources), check 7 (sources and progress), check 8 (direct update after publication) and check 9 (revocation and suspension).
- High risk check beyond criteria: a reviewer runs the suite against the self-hosted stack from the spike once it exists.
