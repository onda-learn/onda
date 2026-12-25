---
workflowStatus: 'completed'
totalSteps: 5
stepsCompleted: ['step-01-detect-mode', 'step-02-load-context', 'step-03-risk-and-testability', 'step-04-coverage-plan', 'step-05-generate-output']
lastStep: 'step-05-generate-output'
nextStep: ''
lastSaved: '2026-12-21'
workflowType: 'testarch-test-design'
inputDocuments:
  - _bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md
  - _bmad-output/initiative-onda-v1/ux-quick-onda/EXPERIENCE.md
  - _bmad-output/initiative-onda-v1/arch-spine-onda-v1/arch-spine-onda-v1.md
  - docs/adr/0010-member-rights.md
  - docs/adr/0011-database-clients.md
  - docs/adr/0012-lesson-version-and-lock.md
  - docs/adr/0013-video-playback.md
  - docs/adr/0014-no-worker-in-v0-1.md
  - docs/adr/0015-cloud-and-self-hosted.md
  - docs/adr/0016-json-for-kind-content.md
  - docs/adr/0017-soft-delete.md
  - docs/adr/0018-integration-tests.md
  - docs/adr/0019-studio-authoring.md
  - docs/data-models/public/
  - docs/features/
  - docs/workflows/
  - docs/development-guide/implementation-rules.md
  - .agents/skills/bmod-tea/knowledge/test-levels-framework.md
  - .agents/skills/bmod-tea/knowledge/risk-governance.md
  - .agents/skills/bmod-tea/knowledge/test-quality.md
  - .agents/skills/bmod-tea/knowledge/nfr-criteria.md
---

# Test Design for QA: Onda v0.1 first release (Learn)

> **Build note, 2026-12-21.** ADR-0019 was rejected. Entering content in Supabase Studio is only a shortcut for the first runnable version. Rules that this document derives from ADR-0019 are out of scope: database enforcement for every role, tests on a privileged connection, and the publication function's rule-by-rule checks. They return with the lesson form.

**Purpose:** The plan that `bmad-tea-automate` red mode follows for each story, and that `bmad-build` must turn green.

**Date:** 2026-12-21
**Author:** BMad TEA (Murat), headless run
**Status:** Draft
**Project:** onda

**Related:** [test-design-architecture.md](test-design-architecture.md) for blockers B-1 to B-4 and the risk register. [onda-handoff.md](onda-handoff.md) for story acceptance criteria.

---

## Executive Summary

**Scope:** The first release of v0.1 (PRD "First release cut", ADR-0019): sign-in, learning screens, lessons and courses entered in Studio, a plain list by course and lecture. Link video only. The cut screens are planned in [Deferred with the cut screens](#deferred-with-the-cut-screens).

**Risk Summary:**

- Total Risks: 20 scored (6 high-priority score ≥6, 11 medium, 3 low), 4 deferred
- Critical Categories: SEC (4 of 6 high), DATA, BUS

**Coverage Summary:**

- P0 tests: ~52 (access denials and the lock for every role)
- P1 tests: ~103 (publish rules, learning rules, courses, release-check happy paths)
- P2 tests: ~23 (error mapping, language, UX states)
- P3 tests: ~2
- **Total**: ~180 cases now (~2.5-4 weeks, one engineer); ~35 deferred

P0 is above the usual 10%. The first release is mostly access rules with no workaround. Most P0 cases are one parameterized test across roles.

**Bands.** ADR-0018 fixes three bands:

| ADR-0018 band | Test Level in this plan | Tool | Location (implementation rules) |
| --- | --- | --- | --- |
| Unit | Unit | Vitest | `__tests__/*.test.ts` beside the code |
| Integration | Integration | Vitest against the local Supabase stack | `__integration_tests__/*.integration.test.ts` |
| Browser | E2E | Playwright on a production build, phone viewport | `tests/e2e/`, one file per release check |

No API or Component level. Every denial, edge case and refusal is Integration (ADR-0018 rule 4).

**Callers.** A admin, M member, M2 another member, S suspended, R removed, X signed out (anon key, no session), SR service client, PG direct connection as `postgres` (how Studio connects, B-4). "Same session" means a client signed in before the rights change.

---

## Not in Scope

| Item | Reasoning | Mitigation |
| --- | --- | --- |
| **Cut screens** (lesson form, upload, sources, preview and publish screens, email flows) | Deferred by ADR-0019 and the PRD cut | Planned in the deferred table; run when each screen ships |
| **Playback on real pilot phones** | Needs devices; `ended` comes from each provider (OQ-3) | Manual pass per source |
| **YouTube, Vimeo and HLS in the browser band** | Third-party embeds are not reproducible in CI (B-3) | Classifier tests; manual phone pass |
| **Studio itself** on Cloud and self-hosted | Studio is not Onda code; self-hosted support unverified | Manual release gate; PG connection reproduces its writes |
| **A superuser disabling triggers** | Studio access grants full database access (ADR-0019) | Operator guide |
| **Load and performance** | No threshold (OQ-1) | Policy shape check (P2-001) |
| **Contract testing (Pact)** | No external API consumer | None needed |
| **pgTAP** | Excluded by ADR-0018 | Integration band |
| **Accessibility audit** | No tool chosen | Manual review per story |
| **OKR measures** | PRD prescribes manual observation | None |

---

## Dependencies & Test Blockers

### Backend/Architecture Dependencies (Pre-Implementation)

1. **B-1 Service functions take their client** - Maintainer - before E01 scoring. Without it R-010, R-011, R-012, R-014 have no integration path.
2. **B-2 Cleanup rule** - Maintainer - before E08. No role can remove a published lesson or an attempt, so the suite cannot remove its rows.
3. **B-3 HTTPS MP4 fixture** - Maintainer - before learning screens.
4. **B-4 Privileged connection** - Maintainer - before lesson tables. Needs a test-only Postgres driver and the local database URL.

### QA Infrastructure Setup (Pre-Implementation)

Built by `bmad-tea-framework` in the first E08 story.

1. **Role callers** - `tests/support/roles.ts`
   - Global setup creates users per run through the Auth Admin API with unique emails (implementation rules: never raw SQL for Auth users).
   - It sets `status`, `is_admin` and the soft-delete trio through PG, as the operator does in Studio.
   - Each caller signs in with `signInWithPassword` through the anon-key client (ADR-0018 rule 3).
   - Shared callers are read-only. A test that changes rights creates its own user.
2. **Factories** - `tests/support/factories.ts`
   - `draftLesson()` inserts a lesson and its parts through PG, as Studio would (C-4).
   - `publishedLesson()` does the same, then calls the publish function. Every fixture passes the real rules.
   - `course()` inserts a course, lectures and placements through PG.
   - Each factory returns its ids. Titles carry a run-unique suffix.
3. **Data lifecycle** (B-2)
   - `supabase db reset` before each suite run, locally and in CI.
   - Tests never delete. They assert only on their own ids. No test asserts a global count.
4. **Browser sessions without email**
   - Playwright global setup creates users through the Admin API and signs each role in once through the sign-in page, saving `storageState`.
   - No email is sent. Invitation and recovery flows are deferred.
5. **Video fixture** (B-3) - a local HTTPS host serves a one-second MP4 and a path that returns 404 for the playback-error state.
6. **Environments**
   - Local and CI: `supabase start`, `next build && next start`.
   - Mock studio checks: `next dev`, because the mock studio is absent from production builds.
   - Release: the browser band against one Cloud project and one self-hosted stack.

**Denial test rule.** Every denial test first asserts that an allowed caller sees or changes the same row. Then it asserts the denied result: zero rows for a read, or the exact SQLSTATE or action code for a write. Without the positive control, a denial test passes in red mode for the wrong reason.

**Example factory pattern** (Browser band; `@seontechnologies/playwright-utils` is enabled in TEA config but not in the spine stack, so check its license before adoption):

```typescript
import { test } from '@seontechnologies/playwright-utils/api-request/fixtures';
import { expect } from '@playwright/test';
import { faker } from '@faker-js/faker';

test('@P1 @E2E learner finds a lesson by course and lecture', async ({ page }) => {
  const suffix = faker.string.alphanumeric(6);
  // course() and publishedLesson() run in a fixture through PG and the publish function
  await page.goto('/lessons');
  const lecture = page.getByRole('region', { name: `Listening ${suffix}` });
  await expect(lecture.getByRole('link', { name: `Open questions ${suffix}` })).toBeVisible();
});
```

---

## Risk Assessment

Full details in the [Architecture doc](test-design-architecture.md#risk-assessment).

### High-Priority Risks (Score ≥6)

| Risk ID | Category | Description | Score | QA Test Coverage |
| ------- | -------- | ----------- | ----- | ---------------- |
| **R-001** | SEC | Learning records read by another member or an admin | **6** | P0-001 |
| **R-002** | DATA | Change lands on a published lesson, from any role | **6** | P0-002 |
| **R-003** | SEC | Suspended, removed or revoked member keeps access | **6** | P0-003 |
| **R-010** | SEC | Learner reads an answer key | **6** | P0-005 |
| **R-015** | BUS | Lesson publishes with an unmet rule | **6** | P1-001 |
| **R-017** | SEC | Table without forced RLS or with an `anon` grant | **6** | P0-006 |

### Medium/Low-Priority Risks (Score 1-5)

| Risk ID | Category | Description | Score | QA Test Coverage |
| ------- | -------- | ----------- | ----- | ---------------- |
| R-005 | SEC | Member publishes, deletes, reads drafts or grants self admin | 3 | P0-004 |
| R-007 | DATA | Reorder loses quiz content | 4 | P1-002 |
| R-008 | TECH | Video `ended` unverified on phones | 4 | P1-003, manual phone pass |
| R-009 | OPS | Self-hosted Studio and migration path unverified | 4 | P1-004, manual gate |
| R-011 | SEC | Privileged write for another member, a draft or a preview | 4 | P1-005 |
| R-012 | DATA | Retry stores a duplicate attempt | 4 | P1-006 |
| R-014 | BUS | Scoring accepts a choice of another question | 4 | P1-007 |
| R-016 | BUS | Deleted lesson or course still listed or readable | 4 | P1-008 |
| R-018 | DATA | No `members` row for a new Auth user | 3 | P1-009 |
| R-019 | SEC | Service-client import spreads | 4 | P1-010 |
| R-024 | SEC | Draft lesson visible through a published course | 4 | P1-011 |
| R-020 | PERF | Policy helper runs per row | 2 | P2-001 |
| R-021 | TECH | Bad token treated as outage, or the reverse | 2 | P2-002 |
| R-022 | BUS | Failed submission discards the learner's choice | 2 | P2-003 |

Deferred risks R-004, R-006, R-013, R-023 are covered in the deferred table.

---

## NFR Test Coverage Plan

| NFR Category | Requirement / Threshold | Planned Validation | Tool / Level | Evidence Artifact | Priority |
| ------------ | ----------------------- | ------------------ | ------------ | ----------------- | -------- |
| Security | Release-check denials; D-1 to D-4; content rules bind every role | P0-001 to P0-006 | Vitest / Integration | Integration JUnit report | P0 |
| Performance | UNKNOWN | Policy shape check | Vitest / Integration | Same report | P2 |
| Reliability | One attempt per id; `unavailable` on Auth outage; retry keeps the choice | P1-006, P2-002, P2-006 | Integration, Unit, E2E | CI reports | P1 |
| Maintainability | Import boundaries; message keys; a test file per policy table | P1-010, P2-005, P0-006 | Lint, Vitest | CI output | P1 |

**Missing thresholds or evidence sources:** No performance threshold (OQ-1). No code coverage target; the 80% gate counts traced P0 and P1 requirements.

---

## Entry Criteria

**A story enters red mode when:**

- [ ] The blockers it depends on are decided (B-2 for all; B-1 for scoring; B-3 for video screens; B-4 for lesson tables)
- [ ] The local stack, role callers and factories exist (first E08 story builds them)
- [ ] The story's scenarios are listed in [onda-handoff.md](onda-handoff.md)
- [ ] The story's data-model pages are `Designed`
- [ ] For a screen story, its mock exists in the mock studio (implementation rules)

**Red means, before `bmad-build` starts:**

- [ ] A failing test exists for every P0 and P1 scenario the story owns
- [ ] Each test compiles, its fixtures run, and it fails at its first behavior assertion. A failure in setup, import or a missing helper is not red.
- [ ] Each denial test passes its positive control, or fails there because the allowed path does not exist yet
- [ ] Write refusals assert an exact SQLSTATE or action code, never "any error"
- [ ] The red run output is attached to the story

## Exit Criteria

**Green means, after `bmad-build`:**

- [ ] All of the story's tests pass, unchanged from red except documented fixture fixes
- [ ] The full unit and integration bands pass; no earlier story regresses
- [ ] Lint, type check and message-key check pass
- [ ] Each new policy, trigger and function has its integration test in the same pull request, and its data-model page is updated (AD-11)
- [ ] No test is skipped, deleted or loosened
- [ ] No open P0 or P1 defect

**First-release exit:**

- [ ] P0 pass rate 100%; P1 pass rate ≥95% with every failure triaged
- [ ] All six high risks mitigated
- [ ] Every release-check denial in scope traced to a passing integration test (Appendix C.1)
- [ ] Browser band passes on Cloud and on self-hosted
- [ ] Manual gates signed off: phone pass per link source; Studio row edits and SQL editor on both targets; migrations on a fresh self-hosted database

---

## Test Coverage Plan

**IMPORTANT:** P0/P1/P2/P3 = **priority and risk level**, NOT execution timing. See "Execution Strategy" for when tests run.

### P0 (Critical)

**Criteria:** Critical business, security, data-integrity, or compliance impact with no safe workaround. Risk score is supporting evidence and is not a required condition.

| Test IDs | Requirement | Test Level | Risk Link | Test Count | Notes |
| -------- | ----------- | ---------- | --------- | ---------: | ----- |
| **P0-001** | Only the learner reads their attempts and progress (D-1, AD-7, release check 7) | Integration | R-001 | 8 | M reads own attempts and progress. A and M2 read none of M's on both tables. S and R read none. Telemetry returns counts only. Boundary: Postgres. Consequence: privacy breach; no workaround. |
| **P0-002** | A published lesson and its parts never change, for every role (D-2, ADR-0019 rules 6, 7) | Integration | R-002 | 12 | Needs B-4. As A, SR and PG: update lesson `title`; insert, update, delete an activity, a question, a key of a published lesson: refused. Direct `status` edit `draft` → `published` and `published` → `draft` as A, SR, PG: refused. Soft delete through the delete function: allowed, only the trio changes. An update changing the trio and `title`: refused. Consequence: learners see changed content; no workaround. |
| **P0-003** | Revoked access ends at the next check in the same session (D-4, ADR-0010, ADR-0017, release check 9) | Integration | R-003 | 9 | Own users per test. `is_admin` cleared: next draft read and draft write refused, published lesson readable. `suspended`: next read on every table returns no row. Soft-deleted member: same. Reactivated: reads again. Sign-in signs out S and R. `private` helpers not callable through the API. |
| **P0-004** | Members cannot write, read or publish drafts, or change their rights (INV-4, release check 2) | Integration | R-005 | 12 | Over M, S, R, X: insert, update, delete on lessons, parts and course tables; read a draft lesson, its parts and a draft course; call the publish and delete functions: refused or no row. M reads a published lesson (positive control). M updates own `is_admin` or `status`, or M2's names: refused. |
| **P0-005** | Answer keys never reach a learner (AD-5, ADR-0011, ADR-0016) | Integration | R-010 | 7 | Needs B-1. `quiz_question_keys` as M, M2, S, R, X: no row; as A: row. Published question content holds only `prompt` and `choices`. Scoring response for choice c carries c's explanation only. M writes a key: refused. |
| **P0-006** | Every table forces RLS, `anon` holds nothing, every policy table has a test (AD-11, ADR-0018) | Integration | R-017 | 4 | Catalog: `relrowsecurity` and `relforcerowsecurity` for each `public` table; no `anon` grant on tables or functions; each table in `pg_policies` has an `__integration_tests__/<table>.integration.test.ts`. |

**Total P0:** ~52 tests

---

### P1 (High)

**Criteria:** Core, frequent, or complex behavior with material user reach and a limited workaround. Risk score is supporting evidence and is not a required condition.

| Test IDs | Requirement | Test Level | Risk Link | Test Count | Notes |
| -------- | ----------- | ---------- | --------- | ---------: | ----- |
| **P1-001** | The publish function checks every rule and names the failure (ADR-0019 rule 5, lesson-publication) | Integration | R-015 | 15 | Needs B-4. As PG and as A. One case per rule, each refusal asserting its SQLSTATE and rule name: blank title; blank goal; no Video; no Quiz; Video with no link; link not HTTPS; provider outside the allow-list (C-1 shared vectors); Quiz with no question; question with fewer than two choices; question without a key; key's correct choice not among the choices; a choice without an explanation; invalid question content; invalid activity content. Valid lesson: published, `published_at` set, M then reads it. Workaround: soft-delete and re-enter, which loses learner records. |
| **P1-002** | Reorder keeps each quiz intact (AD-6, release check 4) | Integration | R-007 | 3 | As PG: swap two activity positions in one transaction (deferred unique passes). Ids unchanged; each question keeps content, key and explanations. |
| **P1-003** | A video end opens the next quiz (AD-9, ADR-0013) | E2E | R-008 | 2 | Needs B-3. MP4 link plays to end; first question gets focus. Manual quiz action visible before the end. Workaround: manual action. |
| **P1-004** | Browser band passes on Cloud and self-hosted (AD-13, ADR-0015) | E2E | R-009 | 2 | At release. Studio steps manual. Workaround: SQL editor. |
| **P1-005** | Learning records: session member only, published lessons only, append-only for every role (ADR-0011, ADR-0019 rule 9) | Integration | R-011 | 8 | Needs B-1, B-4. A request carrying M2's id stores M's id. M inserts into `question_attempts` or `activity_progress`: refused. Update and delete on both as M, A, SR and PG: refused. |
| **P1-006** | One attempt per attempt id (AD-5, UX "Save failed") | Integration | R-012 | 4 | Same id twice: one row, equal responses. Same id in parallel: one row. Same id with another choice: stored result returned. Second video completion: one progress row. |
| **P1-007** | Scoring refuses a foreign choice (ADR-0016) | Integration | R-014 | 3 | Choice of another question: `invalid`, no attempt. Unknown question: `not_found`. Question of a deleted lesson: `not_found`. |
| **P1-008** | Deleted lessons and courses disappear; records and lessons stay (ADR-0017, ADR-0019 rule 10, courses) | Integration | R-016 | 7 | Delete function soft-deletes a published lesson. M and A: lesson, activities, questions return no row. M still reads own attempts and progress. Hard delete of a lesson as A: refused. Soft-deleted course: hidden from M and A; its lessons still readable. |
| **P1-009** | A new Auth user gets a `members` row (AD-2, ADR-0017) | Integration | R-018 | 2 | Admin API creates a user: row `active`, not admin. Deleting that Auth user: refused. |
| **P1-010** | Import boundaries hold (AD-3, ADR-0013) | Unit | R-019 | 2 | Lint fixtures: service-client import outside `server/privileged/`; react-player outside the video component. |
| **P1-011** | Courses never expose a draft lesson (courses feature, `lecture_lessons`) | Integration | R-024 | 5 | M reads a published course, its lectures and placements. Placement of a draft lesson: the course list service returns no entry for it. Draft course: M reads no course, lecture or placement. A reads all. |
| **P1-012** | The version rises on each change to the lesson or its parts (ADR-0019 rule 8) | Integration | - | 3 | As A, SR, PG: change the lesson, an activity, a key: version +1 each. |
| **P1-013** | Admins manage courses, lectures and placements (three course table pages) | Integration | - | 8 | A creates, updates (published course too) and deletes lectures and placements; constraints: unique `(course_id, lesson_id)`, unique positions, positions ≥1, title 1–120, `published_at` iff published. |
| **P1-014** | Members manage their own names and language (`members`) | Integration | - | 3 | M reads own row only; updates `display_name`, `nickname`, `locale`. |
| **P1-015** | URL classifier (AD-9, ADR-0013) | Unit | - | 8 | One accepted URL each for YouTube, Vimeo, MP4, HLS. Rejects embed code, `http:`, an unsupported host, a live URL. Same vectors as P1-001 (C-1). |
| **P1-016** | Kind schemas in TypeScript (ADR-0016) | Unit | - | 5 | Valid and invalid video link, quiz, single-choice question, key, response. |
| **P1-017** | Lesson-family constraints (data-model pages) | Integration | - | 8 | As PG: positions ≥1; unique position per parent; `kind` immutable; JSON object and size limits; `version` ≥1; `title` ≤120 and `goal` ≤500. A draft may hold incomplete content (ADR-0019 rule 11). |
| **P1-018** | Completion and resume rules (learning-progress) | Integration | - | 6 | Video end stores progress, never a score. Quiz complete after as many different questions answered as it asks. Saved position is after the furthest completed. Lesson complete when every activity has a row. Opening a quiz early leaves the video incomplete. |
| **P1-019** | Admin preview stores nothing (ADR-0019 rule 4, ADR-0011 rule 13) | Integration | - | 1 | A scores an answer on a draft: result returned; no attempt and no progress afterwards. |
| **P1-020** | Release check 2: Access (first-release part) | E2E | - | 1 | Sign in, set a new password, switch language, open a lesson, play the link to its end, quiz opens. |
| **P1-021** | Release check 3: Practice | E2E | - | 1 | Wrong choice shows its explanation; Retry; correct choice shows its explanation. |
| **P1-022** | Release check 4: Sequence | E2E | - | 1 | Admin previews Video → Quiz → Video → Quiz; fixture publishes. Learner: quiz 1 feedback leads to video 2; sign out after video 2; sign in resumes at activity 3. |
| **P1-023** | Release check 5: Return | E2E | - | 1 | Sign out and in; saved progress shown; retry a previous question before replaying. |
| **P1-024** | Release check 7: Privacy (progress part) | E2E | - | 1 | Learner opening a lesson sees the notice: only they see progress; the operator has database access. |
| **P1-025** | Release check 9: Revocation | E2E | - | 1 | Admin previews a draft; fixture clears `is_admin`; next draft open shows access lost; published lessons still open. Fixture suspends; next request signs out. |
| **P1-026** | Lessons listed by course and lecture (courses feature) | E2E | - | 1 | Published courses with lectures and lessons in order; unplaced lessons in their own list; a draft lesson absent. |
| **P1-027** | Admin preview in the learner screens (ADR-0019 rule 4) | E2E | - | 1 | A opens a draft, answers, sees feedback; reopening shows no saved progress. |

**Total P1:** ~103 tests

---

### P2 (Medium)

**Criteria:** Secondary behavior with narrower user reach and an acceptable workaround. Risk score is supporting evidence and is not a required condition.

| Test IDs | Requirement | Test Level | Risk Link | Test Count | Notes |
| -------- | ----------- | ---------- | --------- | ---------: | ----- |
| **P2-001** | Policies call helpers once per query (AD-2) | Integration | R-020 | 1 | Every `pg_policies` expression wraps helpers in `(select …)` and passes no row column. |
| **P2-002** | Token failure means signed out; Auth outage means `unavailable` (AD-10) | Unit | R-021 | 3 | Invalid token → `unauthenticated`. Auth unreachable → `unavailable`, no sign-out. |
| **P2-003** | A failed submission keeps the choice and the attempt id (AD-10) | Unit | R-022 | 2 | Retry state keeps both. A new Check gets a new id. |
| **P2-004** | SQLSTATE maps to one action code (AD-4, implementation rules) | Unit | - | 3 | Each custom SQLSTATE maps to its code; unknown → `unavailable`. |
| **P2-005** | Language resolution and message keys (AD-12) | Unit | - | 4 | Saved locale, then browser, then default. `en.json` and `vi.json` key sets equal. |
| **P2-006** | UX states on real data (EXPERIENCE state patterns) | E2E | - | 3 | Playback error: 404 fixture link shows "The video couldn't load" and Retry playback. Offline submission: `context.setOffline(true)` before Check keeps the choice; Retry online stores one attempt. Access lost: lesson deleted while open shows the access-lost message and no content. |
| **P2-007** | UX states on mock routes (C-3) | E2E | - | 4 | Against `next dev`, `/studio` mocks with `?state=`: save failed, loading video, checking, empty review list. Asserts message keys and the recovery control. Rendering only. |
| **P2-008** | Telemetry returns day counts (spine Telemetry) | Integration | - | 2 | Counts only; at least the test's own attempts. |
| **P2-009** | `content_language` is set on each lesson (lesson-activities) | Integration | - | 1 | Insert without it: refused. |

**Total P2:** ~23 tests

---

### P3 (Low)

**Criteria:** Rare, cosmetic, or experimental behavior with minimal impact and an easy workaround. Risk score is supporting evidence and is not a required condition.

| Test IDs | Requirement | Test Level | Risk Link | Test Count | Notes |
| -------- | ----------- | ---------- | --------- | ---------: | ----- |
| **P3-001** | CSP lists the allow-list frame hosts (AD-9) | E2E | - | 1 | Lesson page header names YouTube and Vimeo frame hosts. |
| **P3-002** | App serves a lesson with no AI key (ADR-0014) | E2E | - | 1 | Browser band runs with no AI variable set. |

**Total P3:** ~2 tests

---

### Deferred with the cut screens

These run when the named screen or table ships. Priority applies then.

| Test IDs | Requirement | Test Level | Risk Link | Test Count | Notes |
| -------- | ----------- | ---------- | --------- | ---------: | ----- |
| **D-001** | Release check 1: form, link preview, rejected-link recovery, publish screen | E2E | - | 1 | P1 when the lesson form ships. |
| **D-002** | Upload: admin-only signing, type by extension and MIME, SVG refused, size limit, interrupted upload resumes, abandoned upload unlinked (AD-8, ADR-0014) | Integration | - | 10 | P1 with uploads and `files`. Includes the publication rule "uploaded file that Onda has verified". |
| **D-003** | Draft file playback URL never reaches a member (AD-8, release check 2) | Integration | R-006 | 7 | P0 with uploads. |
| **D-004** | Lesson sources admin-only, no signing for non-admins, no direct object access (D-5, release checks 6, 7) | Integration | R-004 | 6 | P0 with sources. |
| **D-005** | Release check 6: save a document and a note, reopen, remove one | E2E | - | 1 | P1 with sources. |
| **D-006** | Stale draft save returns `conflict` (ADR-0012) | Integration | R-013 | 3 | P1 with the form's save function. |
| **D-007** | Release check 8: editor left open shows the conflict state | E2E | - | 1 | P1 with the form. Enforcement already in P0-002. |
| **D-008** | Release check 2: invitation and recovery links (`auth.admin.generateLink`) | E2E | - | 2 | P1 with email flows. |
| **D-009** | Playback URL lifetime equals the named constant | Integration | R-023 | 1 | P3 with uploads. |
| **D-010** | Lint rejects Storage API calls outside the storage module (ADR-0015) | Unit | - | 1 | P1 with uploads. |
| **D-011** | `files` and `lesson_sources` CRUD rows (Appendix C.2) | Integration | - | 4 | With their tables. |

---

## Execution Strategy

**Philosophy:** Run everything in PRs. The first release has no expensive suite.

### Every PR: All Three Bands (~10-15 min)

- Lint, type check, message-key check
- Unit band
- `supabase start`, `supabase db reset`, integration band (files in parallel)
- `next build`, browser band at a phone viewport; mock-route project against `next dev`

### Nightly: k6 Performance Tests

None. No performance threshold (OQ-1).

### Weekly: Chaos & Long-Running

None.

### Release

- Browser band against Cloud and self-hosted (P1-004).
- **Manual tests** (excluded from automation): phone pass per link source; Studio table editor and SQL editor on both targets (enter, publish, delete a lesson; edit `status` and `is_admin`; soft-delete a member); migrations on a fresh self-hosted database.

---

## QA Effort Estimate

| Priority | Count | Effort Range | Notes |
| -------- | ----- | ------------ | ----- |
| P0 | ~52 | ~1-1.5 weeks | Role callers, PG connection, positive controls |
| P1 | ~103 | ~1-2 weeks | Publish rules, factories, browser happy paths |
| P2 | ~23 | ~2-4 days | Unit logic, state checks |
| P3 | ~2 | ~0.5 day | Header and env checks |
| **Total** | ~180 | **~2.5-4 weeks** | **One engineer with agent help** |

**Assumptions:** Includes harness setup in the first E08 story. Excludes deferred tests, maintenance and manual gates.

---

## Implementation Planning Handoff

| Work Item | Owner | Target Milestone | Dependencies/Notes |
| --------- | ----- | ---------------- | ------------------ |
| Decide B-1 to B-4; amend ADR-0018, ADR-0013, spine | Maintainer | Before E08 | Architecture doc |
| Harness: CI stack, role callers, PG connection, factories, catalog test | Dev | E08 first story | `bmad-tea-framework` |
| Shared URL vectors for classifier and publish function | Dev | E02 data story | C-1 |
| HTTPS MP4 fixture host | Dev | First learning-screen story | B-3 |
| Manual release gate checklist | Maintainer | Release | Spine Pre-ship gates |

---

## Interworking & Regression

| Service/Component | Impact | Regression Scope | Validation Steps |
| ----------------- | ------ | ---------------- | ---------------- |
| **`private` helpers** | Every policy | Whole integration band | Full band on any helper change |
| **Lock and version triggers** | Every lesson write, every role | P0-002, P1-002, P1-012, P1-017 | Full band on any trigger change |
| **Publish function** | Every published lesson | P1-001 | Run on any rule change; the later form reuses it |
| **`server/privileged/` scoring** | Bypasses RLS | P0-005, P1-005, P1-006, P1-007 | Strictest review |

**Regression test strategy:** Every story runs the full unit and integration bands. A story never edits an earlier story's tests to pass.

---

## Appendix A: Code Examples & Tagging

Integration pattern (denial with positive control, and a refusal for every role):

```typescript
import { describe, it, expect } from 'vitest';
import { roles, pg } from '@/tests/support/roles';
import { publishedLesson } from '@/tests/support/factories';

describe('lessons lock', () => {
  it('@P0 refuses a title change on a published lesson for Studio', async () => {
    const lesson = await publishedLesson();
    const asMember = await roles.member.from('lessons').select('id').eq('id', lesson.id);
    expect(asMember.data).toHaveLength(1); // positive control: published and readable
    await expect(
      pg.query('update public.lessons set title = $1 where id = $2', ['Changed', lesson.id]),
    ).rejects.toMatchObject({ code: lesson.lockedSqlstate });
  });
});
```

Tags: `@P0`…`@P3`, `@E2E`, `@RC2`…`@RC9` (release check), `@mock` for the mock-route project.

```bash
npx playwright test --grep @RC4
npx vitest run --project integration --testNamePattern @P0
```

---

## Appendix B: Knowledge Base References

- **Risk Governance**: `risk-governance.md` - Risk scoring
- **Test Priorities Matrix**: `test-priorities-matrix.md` - P0-P3 criteria
- **Test Levels Framework**: `test-levels-framework.md` - Level selection
- **Test Quality**: `test-quality.md` - No hard waits, ≤1000 lines, <1.5 min per test
- **NFR Criteria**: `nfr-criteria.md` - NFR planning

---

## Appendix C: Traceability

### C.1 v0.1 release checks at the first-release boundary

| Check | Status | Happy path (E2E) | Denials and rules (Integration or Unit) | Deferred part |
| --- | --- | --- | --- | --- |
| 1 Publish | Deferred | - | P1-001 (publish rules), P1-015 | Form, preview screen, upload, blocked embed, interrupted upload: D-001, D-002 |
| 2 Access | Partial | P1-020, P1-003 | P0-004 (cannot publish, read drafts) | Invitation, recovery (D-008); draft file links (D-003) |
| 3 Practice | Full | P1-021 | P0-005, P1-006, P1-007 | - |
| 4 Sequence | Full | P1-022 | P1-002, P1-018, P1-019 | - |
| 5 Return | Full | P1-023 | P1-018 | - |
| 6 Lesson sources | Deferred | - | - | D-004, D-005 |
| 7 Privacy | Partial | P1-024 | P0-001 | Document and note: D-004 |
| 8 Publication | Partial | - | P0-002 (lock for every role) | Editor left open: D-007 |
| 9 Revocation | Full | P1-025 (preview stands in for the draft edit) | P0-003 | - |

### C.2 Access rows

| Table | Operation | Allowed | Allowed path | Denials (Integration) | Priority |
| --- | --- | --- | --- | --- | --- |
| `members` | Create | Server (trigger) | P1-009 | - | P1 |
| `members` | Read | Member, own, not deleted | P1-014 | M2, S, R, X: P0-003, P1-014 | P0 |
| `members` | Update | Member names and locale; operator status and admin flag | P1-014; operator via PG fixture and manual gate | M own `is_admin`/`status`, M on M2: P0-004 | P0 |
| `members` | Delete | Operator, soft delete in Studio | Manual; effect in P0-003 | M: P0-004; Auth user deletion: P1-009 | P0 |
| `lessons` | Create | Admin (Studio) | Factories via PG | M, S, R, X: P0-004 | P0 |
| `lessons` | Read | Admin; Member once published; not deleted | P0-004 control, P1-019 | Draft for M: P0-004; deleted: P1-008 | P0 |
| `lessons` | Update | Admin, draft; status only via publish function | P1-001, P1-012 | Published, direct status, every role: P0-002; M: P0-004 | P0 |
| `lessons` | Delete | Admin, soft, via delete function | P1-008 | M: P0-004; hard delete: P1-008 | P1 |
| `lesson_activities` | Create / Update / Delete | Admin, draft | P1-002, P1-017 | Published, every role: P0-002; M: P0-004 | P0 |
| `lesson_activities` | Read | As lesson | P1-018 | Draft for M: P0-004; deleted lesson: P1-008 | P0 |
| `quiz_questions` | Create / Update / Delete | Admin, draft | P1-017 | Published, every role: P0-002; M: P0-004 | P0 |
| `quiz_questions` | Read | As lesson | P0-005 | Draft for M: P0-004; deleted lesson: P1-008 | P0 |
| `quiz_question_keys` | Create / Update / Delete | Admin, draft | P1-012 | M: P0-005; published, every role: P0-002 | P0 |
| `quiz_question_keys` | Read | Admin | P0-005 control | M, M2, S, R, X: P0-005 | P0 |
| `question_attempts` | Create | Server, published lesson | P1-006 | M insert: P1-005; draft: P1-019 | P1 |
| `question_attempts` | Read | Member, own | P0-001 | A, M2, S, R: P0-001 | P0 |
| `question_attempts` | Update / Delete | Never, every role | - | M, A, SR, PG: P1-005 | P1 |
| `activity_progress` | Create | Server, published lesson | P1-018 | M insert: P1-005; draft: P1-019 | P1 |
| `activity_progress` | Read | Member, own | P0-001 | A, M2, S, R: P0-001 | P0 |
| `activity_progress` | Update / Delete | Never, every role | - | M, A, SR, PG: P1-005 | P1 |
| `courses` | Create | Admin (Studio) | P1-013 | M, S, R, X: P0-004 | P1 |
| `courses` | Read | Admin all; Member published; not deleted | P1-011 | Draft for M: P1-011; deleted: P1-008 | P1 |
| `courses` | Update | Admin, any time | P1-013 | M: P0-004 | P1 |
| `courses` | Delete | Admin, soft | P1-008 | M: P0-004 | P1 |
| `lectures` | Create / Update / Delete (hard) | Admin | P1-013 | M: P0-004 | P1 |
| `lectures` | Read | As course | P1-011 | Draft course for M: P1-011 | P1 |
| `lecture_lessons` | Create / Update / Delete (hard) | Admin | P1-013 | M: P0-004 | P1 |
| `lecture_lessons` | Read | As course; lesson shown only if published | P1-011 | Draft lesson in published course: P1-011 | P1 |
| `files` | All four | Server / Admin | Deferred | D-011 | Deferred |
| `lesson_sources` | All four | Admin | Deferred | D-004, D-011 | Deferred |

### C.3 ADR Confirmation bullets

| ADR | Confirmation | Test | Level | Priority |
| --- | --- | --- | --- | --- |
| 0010 | Revoke admin flag, repeat draft edit in same session; edit fails, published lesson opens | P0-003 | Integration | P0 |
| 0010 | Suspend, repeat read with same token; no row | P0-003 | Integration | P0 |
| 0010 | Create Auth user; `members` row exists | P1-009 | Integration | P1 |
| 0010 | Admin reads no attempt of another member | P0-001 | Integration | P0 |
| 0011 | Member reads answer key; no row | P0-005 | Integration | P0 |
| 0011 | Member inserts attempt; refused | P1-005 | Integration | P1 |
| 0011 | Draft preview submission; no attempt, no progress | P1-019 | Integration | P1 |
| 0011 | Same attempt id twice; one attempt, equal responses | P1-006 | Integration | P1 |
| 0011 | Lint rejects service-client import outside `server/privileged/` | P1-010 | Unit | P1 |
| 0012 | Two sessions save from the same version; second fails | D-006 | Integration | Deferred |
| 0012 | Publish, then save from earlier version; fails | P0-002 (every write after publication refused); save path: D-006 | Integration | P0 |
| 0012 | Admin token updates published lesson directly; refused | P0-002 | Integration | P0 |
| 0012 | Reorder keeps questions, answers, feedback | P1-002 | Integration | P1 |
| 0013 | Classifier: one URL per source, embed code, unsupported host | P1-015 | Unit | P1 |
| 0013 | Browser test ends a video and finds the first question | P1-003 | E2E | P1 |
| 0013 | Pilot phones play each source to its end | Manual gate | - | - |
| 0013 | Lint rejects react-player outside the video component | P1-010 | Unit | P1 |
| 0014 | Fresh installation serves a lesson with one container and no AI key | P3-002; container: manual gate | E2E | P3 |
| 0014 | Abandoned upload leaves an unreferenced file row | D-002 | Integration | Deferred |
| 0015 | Release checks pass on Cloud and self-hosted | P1-004; Studio: manual gate | E2E | P1 |
| 0015 | Fresh database reaches a working installation through migrations and env only | `supabase db reset` every run; self-hosted: manual gate | Integration | P1 |
| 0015 | Lint rejects Storage API calls outside the storage module | D-010 | Unit | Deferred |
| 0016 | Content failing its kind schema; save fails | P1-016 (TypeScript); P1-001 (publish function) | Unit, Integration | P1 |
| 0016 | Response naming another question's choice; refused | P1-007 | Integration | P1 |
| 0016 | Question with no correct choice; publication fails | P1-001 | Integration | P1 |
| 0016 | Member reads answer key; no row | P0-005 | Integration | P0 |
| 0017 | Delete published lesson; members cannot read it, attempts remain | P1-008 | Integration | P1 |
| 0017 | Change title of published lesson; refused | P0-002 | Integration | P0 |
| 0017 | Remove member, repeat read with same token; no row | P0-003 | Integration | P0 |
| 0017 | Delete Auth user with a `members` row; refused | P1-009 | Integration | P1 |
| 0018 | CI fails when a policy table has no test file | P0-006 | Integration | P0 |
| 0018 | Integration band covers every release-check denial | C.1, reviewed by `bmad-tea-trace` | - | P0 |
| 0019 | Publish a valid lesson through the function with a privileged connection; members read it | P1-001 | Integration | P1 |
| 0019 | Break each publication rule; the function refuses and names it | P1-001 | Integration | P1 |
| 0019 | Set status to `published` directly; refused | P0-002 | Integration | P0 |
| 0019 | Change a published lesson with a privileged connection; refused | P0-002 | Integration | P0 |
| 0019 | Update an attempt with a privileged connection; refused | P1-005 | Integration | P1 |

---

## Appendix D: Assumptions made in this headless run

1. [ASSUMPTION] System-level mode; stories referenced by epic because the ticket tree is being sliced in parallel.
2. [ASSUMPTION] ADR-0018's Browser band is written as E2E; no API or Component level.
3. [ASSUMPTION] Phone viewport is Playwright's `Pixel 7` device on Chromium.
4. [ASSUMPTION] Studio acts as the `postgres` role; a direct connection reproduces it (B-4).
5. [ASSUMPTION] The fixture MP4 uses a codec Playwright's Chromium decodes, or the band runs on the Chrome channel; decided in `bmad-tea-framework`.
6. [ASSUMPTION] No per-test cleanup; `supabase db reset` per run (B-2).
7. [ASSUMPTION] A suspended member reads no row, own `members` row included (C-2).
8. [ASSUMPTION] `files` and `lesson_sources` ship with the lesson form.
9. [ASSUMPTION] In the first release a member sets a password from a signed-in screen; the invite path is deferred.
10. [ASSUMPTION] Release check 9's browser part uses the admin's draft preview in place of a draft edit, since no edit screen exists.
11. [ASSUMPTION] Mock-route checks run against `next dev`, because the mock studio is absent from production builds (C-3).
12. [ASSUMPTION] The 80% gate counts traced P0 and P1 requirements. Code coverage target: UNKNOWN.
13. [ASSUMPTION] Effort assumes one engineer with agent help; the maintainer owns every item.

---

**Generated by:** BMad TEA Agent
**Workflow:** `bmad-tea-test-design`
**Version:** 4.0 (BMad v6)
