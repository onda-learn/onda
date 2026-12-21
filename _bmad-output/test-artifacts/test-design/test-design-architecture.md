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
  - .agents/skills/bmod-tea/knowledge/adr-quality-readiness-checklist.md
  - .agents/skills/bmod-tea/knowledge/nfr-criteria.md
  - .agents/skills/bmod-tea/knowledge/test-levels-framework.md
  - .agents/skills/bmod-tea/knowledge/risk-governance.md
  - .agents/skills/bmod-tea/knowledge/test-quality.md
  - .agents/skills/bmod-tea/knowledge/playwright-cli.md
---

# Test Design for Architecture: Onda v0.1 first release (Learn)

> **Build note, 2026-12-21.** ADR-0019 was rejected. Entering content in Supabase Studio is only a shortcut for the first runnable version. Rules that this document derives from ADR-0019 are out of scope: database enforcement for every role, tests on a privileged connection, and the publication function's rule-by-rule checks. They return with the lesson form.

**Purpose:** Testability gaps, risks and NFR needs that the maintainer must settle before red-mode tests are written. The [QA document](test-design-qa.md) holds the scenarios.

**Date:** 2026-12-21
**Author:** BMad TEA (Murat), headless run
**Status:** Architecture Review Pending
**Project:** onda
**PRD Reference:** `_bmad-output/initiative-onda-v1/prd-onda-v1/prd-onda-v1.md` (v0.1 scope, "First release cut", D-1 to D-5, release checks 1 to 9)
**ADR Reference:** `docs/adr/0010` to `docs/adr/0019`; test bands fixed by ADR-0018; Studio authoring by ADR-0019

---

## Executive Summary

**Scope:** The first release of v0.1: sign-in, learning screens, lessons and courses entered in Supabase Studio, published lessons listed by course and lecture. Video is link only. Lesson form, upload, lesson sources, preview and publish screens, and email flows are deferred to later in v0.1 and planned as deferred.

**Business Context** (from PRD):

- **Revenue/Impact:** None stated. The pilot asks whether a learner returns after a lesson. No targets (OQ-1).
- **Problem:** A learner watches a video on a phone, answers, gets feedback and returns for review.
- **GA Launch:** UNKNOWN.

**Architecture:**

- **Key Decision 1:** Postgres reads member rights on every check (AD-2, ADR-0010).
- **Key Decision 2:** Studio bypasses RLS, so the database enforces every content rule for every role: the lock, the publish function, append-only records, the version rise (ADR-0019).
- **Key Decision 3:** The server scores with the service client after a member-client check (AD-3, AD-5).

**Expected Scale:** One organization, tens of members.

**Risk Summary:**

- **Total risks**: 24 registered; 20 scored for the first release, 4 deferred with the cut screens
- **High-priority (≥6)**: 6
- **Test effort**: ~180 cases now (~2.5 to 4 weeks, one engineer); ~35 deferred

---

## Quick Guide

### 🚨 BLOCKERS - Team Must Decide (Can't Proceed Without)

1. **B-1: Service functions take their client as an argument** - The implementation rules put business rules in service functions. Scoring and the learning-record write use the service client after a member-client check (AD-3). For Vitest to call them against the local stack, each must receive the member client and the verified member id, not build them from `next/headers`. ADR-0018 also names only Postgres objects for the integration band; add these functions. Affects ADR-0018 Decision table and spine AD-3. (recommended owner: Maintainer, before the first E01 scoring story)
2. **B-2: The cleanup rule in ADR-0018** - ADR-0018 Consequences says "each test must create and remove its own rows". ADR-0019 makes removal impossible for every role: a published lesson never changes, attempts and progress refuse delete, and an Auth user with a `members` row cannot be deleted (ADR-0017). Replace with: create uniquely named rows, scope assertions to the test's own ids, reset the database once per run. (recommended owner: Maintainer, before the first E08 story)
3. **B-3: The browser video fixture** - The classifier and the publish function accept HTTPS links only. Third-party embeds are not reproducible in CI, and Playwright's bundled Chromium does not decode H.264. Decide: the browser band plays an HTTPS direct-MP4 link served by a local fixture host, in a codec the test browser decodes; YouTube, Vimeo and HLS go to the manual phone pass. Affects spine Pre-ship gates and ADR-0013 Confirmation. (recommended owner: Maintainer, before the first learning-screen story)
4. **B-4: A privileged connection in the integration band** - ADR-0018 rule 3 says "A test signs in through the Supabase client". Rules that bind every role (ADR-0019 rules 5 to 10) must also be tested as Studio connects: a direct Postgres connection as the `postgres` role, plus the service client. That needs a test-only Postgres driver (`pg` is MIT; check before adding) and the local database URL. AD-4 bans direct connections in application code only. Amend ADR-0018 rule 3. (recommended owner: Maintainer, before the first lesson-table story)

**What we need from team:** Settle these four before `bmad-tea-automate` red mode runs for E08.

---

### ⚠️ HIGH PRIORITY - Team Should Validate (We Provide Recommendation, You Approve)

1. **C-1: Two copies of the video allow-list** - AD-9 has one TypeScript classifier. ADR-0019 makes the publish function check content shapes, so the allow-list now also lives in SQL. Keep one list of test URLs and run it against both, so they cannot drift. Affects AD-9 and ADR-0013 decision 2. (Maintainer approves; E02 data story)
2. **C-2: A suspended member's own `members` row** - `members.md` Read says "The member's own row, unless deleted". The shared rule in `public/README.md` says every read checks the caller is active. The plan follows the shared rule: a suspended member reads no row. (Maintainer confirms; E08)
3. **C-3: Mock studio in the browser band** - Agreed, with limits. The mock studio does not exist in a production build, and its mocks run no Server Action. Mock checks therefore run as a separate Playwright project against `next dev` and prove rendering and message keys only. Playback error, offline submission and access lost stay on real data, because their recovery (same attempt id, retry playback) is the risk and real data reaches them cheaply. Mocks cover save failed, loading, checking and empty review list. (Maintainer approves; E01)
4. **C-4: Fixture lessons through the publish function** - Test factories enter lessons as Studio would, through the privileged connection, and publish through the publish function. Every fixture then passes the real rules. (Maintainer approves; ticket plan)

**What we need from team:** Approve or change each recommendation.

---

### 📋 INFO ONLY - Solutions Provided (Review, No Decisions Needed)

1. **Test strategy**: ADR-0018 bands. Unit, Integration, Browser (written as E2E). Every denial is Integration.
2. **Tooling**: Vitest 5.1, Playwright 1.66, Supabase CLI 3.7. No pgTAP. No Pact: no external API consumer.
3. **Tiered CI/CD**: Every PR runs all three bands. Release runs the browser band on Cloud and self-hosted, plus manual gates.
4. **Coverage**: ~180 cases, mapped to risks, release checks, the CRUD rows of twelve tables and the ADR confirmations ([QA doc, Appendix C](test-design-qa.md#appendix-c-traceability)).
5. **Quality gates**: P0 100%, P1 ≥95% with failures triaged, high risks mitigated, every release-check denial traced.

---

## For Architects and Devs - Open Topics 👷

### Risk Assessment

**Total risks identified**: 20 scored (6 high-priority score ≥6, 11 medium, 3 low), plus 4 deferred

Numbered by first appearance in the PRD, then the ADRs, the spine, and the feature pages. Owner for all: Maintainer.

#### High-Priority Risks (Score ≥6) - IMMEDIATE ATTENTION

| Risk ID | Category | Description | Probability | Impact | Score | Mitigation | Owner | Timeline |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ---------- | ----- | -------- |
| **R-001** | **SEC** | "Only the learner can see their saved position, attempts and results" (D-1). A missing owner filter or an admin policy exposes one learner's records (AD-7, release check 7). | 2 | 3 | **6** | Self-read policies only; telemetry returns counts | Maintainer | E01 |
| **R-002** | **DATA** | "Once published, the lesson and its activities and sources are read-only" (D-2). Studio "connects with a role that bypasses RLS" (ADR-0019), so a lock in RLS or server code lets Studio or an admin token change a published lesson. | 2 | 3 | **6** | Trigger lock for every role; status edits refused | Maintainer | E03 |
| **R-003** | **SEC** | "The server denies the revoked access on the next permission check, even in an existing session" (D-4). A helper fault "affects every table" (ADR-0010). | 2 | 3 | **6** | Live helpers in every policy; sign-in signs out non-active members | Maintainer | E08 |
| **R-010** | **SEC** | "A learner must not obtain a correct answer before submitting" (ADR-0011 driver 1). Key readable through the API, stored in question content, or returned for other choices. | 2 | 3 | **6** | Admin-only key rows; feedback for the submitted choice only | Maintainer | E01 |
| **R-015** | **BUS** | "The database cannot enforce one correct choice per question. Publication must check it" (ADR-0016); "Entering JSON by hand is error-prone" (ADR-0019). A hand-entered lesson publishes broken and the lock prevents correction. | 3 | 2 | **6** | Publish function checks every rule and names it; only path to `published` | Maintainer | E03 |
| **R-017** | **SEC** | "A table without RLS. A policy that only a screen test covers" (AD-11 Prevents). One missing `force row level security` or `anon` grant exposes a table. | 2 | 3 | **6** | Catalog test with the first migration | Maintainer | E08 first story |

#### Medium-Priority Risks (Score 3-5)

| Risk ID | Category | Description | Probability | Impact | Score | Mitigation | Owner |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ---------- | ----- |
| R-005 | SEC | "Members cannot publish" (release check 2; INV-4). A member calls the publish or delete function, reads a draft, or sets their own `is_admin`. | 1 | 3 | 3 | Admin check in each function and draft policy; column grants on `members` | Maintainer, E08, E03 |
| R-007 | DATA | "A reorder losing quiz content" (AD-6). A position swap in Studio hits the unique constraint, or a delete-and-recreate changes ids. | 2 | 2 | 4 | Deferred unique constraints; stable ids | Maintainer, E02 |
| R-008 | TECH | "Which providers, streams and file formats pass playback and quiz transition tests on pilot phones?" (OQ-3). | 2 | 2 | 4 | Manual quiz action; manual phone pass | Maintainer, E01 |
| R-009 | OPS | "Verify the deployed Studio version before inviting learners" (PRD). Self-hosted row edits, SQL editor and migration command unverified (ADR-0015). Studio is now the only authoring tool. | 2 | 2 | 4 | Release gate on both targets | Maintainer, release |
| R-011 | SEC | "A fault in `server/privileged/` bypasses RLS" (ADR-0011). An attempt or progress row stored for another member, a draft, or a preview. | 2 | 2 | 4 | Member id from session; published check before write | Maintainer, E01 |
| R-012 | DATA | "A repeated request must have no second effect" (ADR-0011 driver 4). | 2 | 2 | 4 | Attempt id as key; stored result returned | Maintainer, E01 |
| R-014 | BUS | "The database cannot enforce that a response names a choice of its question" (ADR-0016). | 2 | 2 | 4 | Scoring checks the choice | Maintainer, E01 |
| R-016 | BUS | "Every policy and list must exclude deleted rows. A missed filter shows a removed lesson" (ADR-0017). Applies to lessons, their parts and courses. | 2 | 2 | 4 | Parent-set filters exclude deleted rows | Maintainer, E03 |
| R-018 | DATA | "A migration creates the trigger that adds a `members` row for each new Auth user" (AD-2). | 1 | 3 | 3 | Trigger test | Maintainer, E08 |
| R-019 | SEC | "Without a lint rule, service-client use spreads to new call sites" (AD-3). | 2 | 2 | 4 | Lint import boundaries | Maintainer, E08 |
| R-024 | SEC | "A lesson that is still a draft stays hidden, even inside a published course" (courses feature). A course list built from placements shows a draft lesson. | 2 | 2 | 4 | List reads lessons through the member client | Maintainer, E01 |

#### Low-Priority Risks (Score 1-2)

| Risk ID | Category | Description | Probability | Impact | Score | Action |
| ------- | -------- | ----------- | ----------- | ------ | ----- | ------ |
| R-020 | PERF | "A helper that takes a row column runs once per row" (AD-2). | 1 | 2 | 2 | Catalog check of policy text |
| R-021 | TECH | "Treating a bad token as an outage trapped members on an error page" (AD-10). | 1 | 2 | 2 | Unit test of the mapping |
| R-022 | BUS | "A lost connection keeps the learner's input on screen" (AD-10). | 1 | 2 | 2 | Unit and browser state tests |

**Deferred risks** (rescore when the cut screens ship): R-004 learner reads lesson sources (D-5; was 6), R-006 draft file playback URL reaches a member (AD-8; was 6), R-013 stale draft save overwrites newer work (ADR-0012; was 4), R-023 issued playback link outlives revocation (was 2). Their tests are in the QA doc's deferred table.

#### Risk Category Legend

- **TECH**: Technical/Architecture (flaws, integration, scalability)
- **SEC**: Security (access controls, auth, data exposure)
- **PERF**: Performance (SLA violations, degradation, resource limits)
- **DATA**: Data Integrity (loss, corruption, inconsistency)
- **BUS**: Business Impact (UX harm, logic errors, revenue)
- **OPS**: Operations (deployment, config, monitoring)

---

### NFR Testability Requirements

| NFR Category | Threshold / Requirement | Current Design Support | Gap / Decision Needed | Planned Evidence |
| ------------ | ----------------------- | ---------------------- | --------------------- | ---------------- |
| Security | Release-check denials; D-1 to D-4; `anon` holds no right; content rules bind every role | Supported (AD-2, AD-5, AD-7, ADR-0019) | B-1, B-4 | Integration report; catalog test |
| Performance | UNKNOWN | Partial (`(select …)` rule) | None for the first release | Catalog check |
| Reliability | One attempt per id; `unavailable` on Auth outage | Supported | None | Integration and unit reports |
| Maintainability | Lint boundaries; message keys; a test per policy | Supported | None | CI output |

**Unknown thresholds:** No latency or throughput target (OQ-1). No load test is planned.

**Assessment boundary:** Final PASS/CONCERNS/FAIL status belongs in `nfr-assess` after implementation evidence exists.

---

### Testability Concerns and Architectural Gaps

**🚨 ACTIONABLE CONCERNS - Architecture Team Must Address.**

#### 1. Blockers to Fast Feedback (WHAT WE NEED FROM ARCHITECTURE)

| Concern | Impact | What Architecture Must Provide | Owner | Timeline |
| ------- | ------ | ------------------------------ | ----- | -------- |
| **B-1 Scoring has no test seam** | R-010, R-011, R-012, R-014 only reachable through a browser | Service functions take client and member id; amend ADR-0018 band table | Maintainer | Before E01 scoring |
| **B-2 Cleanup rule contradicts immutability** | Suite cannot follow ADR-0018 | Amend ADR-0018 Consequences | Maintainer | Before E08 |
| **B-3 External video in CI** | Video-to-quiz browser tests flaky | Local HTTPS MP4 fixture; amend spine Pre-ship gates | Maintainer | Before learning screens |
| **B-4 No privileged connection in tests** | ADR-0019 rules untested as Studio runs them | Test-only Postgres driver; amend ADR-0018 rule 3 | Maintainer | Before lesson tables |

#### 2. Architectural Improvements Needed (WHAT SHOULD BE CHANGED)

1. **Refuse writes with named SQLSTATE codes from the first migration**
   - **Current problem**: RLS read denials return zero rows; write refusals vary.
   - **Required change**: Every trigger and function refusal raises a custom SQLSTATE from the repository list. The publish function's message names the failed rule.
   - **Impact if not fixed**: A red test against a missing table passes, because any error looks like a denial.
   - **Owner**: Maintainer · **Timeline**: E08 first migration

2. **Accept that a superuser can disable triggers**
   - **Current problem**: Studio's SQL editor runs as a superuser, which can disable a trigger. ADR-0019 already notes Studio access "also grants full database access".
   - **Required change**: None in code. State it in the operator guide.
   - **Impact if not fixed**: An operator could bypass the lock deliberately. Tests cannot prevent it.
   - **Owner**: Maintainer · **Timeline**: Setup guide

---

### Testability Assessment Summary

**📊 CURRENT STATE - FYI.**

#### What Works Well

- ✅ Rights and content rules live in Postgres, so each is testable through a real connection.
- ✅ ADR-0019 puts the publication rules in one function with named refusals: one test per rule.
- ✅ No browser table queries (AD-3); the API surface is the data model plus known functions.
- ✅ One result shape and code registry (AD-10) give exact assertions.
- ✅ Seeds in TypeScript through the Admin API (implementation rules) match the fixture plan.

#### Accepted Trade-offs (No Action Required)

- **A learner can mark a video finished without watching** - ADR-0013.
- **An external link URL is visible to learners** - PRD Video sources.
- **A publication from Studio records no publisher** - ADR-0019 rule 13.
- **A learner can guess by retrying** - ADR-0011.

---

### Risk Mitigation Plans (High-Priority Risks ≥6)

All six must be mitigated before the first-release checks run. Scenarios are in the [QA doc](test-design-qa.md).

#### R-001: Learning records read by another member or an admin (Score: 6) - HIGH

**Mitigation Strategy:**

1. Policies on `question_attempts` and `activity_progress` filter by owner and the active check. No admin policy.
2. The telemetry function returns counts only.

**Owner:** Maintainer · **Timeline:** E01 · **Status:** Planned · **Verification:** P0-001

#### R-002: Change lands on a published lesson (Score: 6) - HIGH

**Mitigation Strategy:**

1. A trigger on the lesson and each part refuses any change after publication except the soft-delete trio, for every role.
2. A trigger refuses a direct edit of `status`; only the publish function sets `published`.

**Owner:** Maintainer · **Timeline:** E03 · **Status:** Planned · **Verification:** P0-002 (needs B-4)

#### R-003: Revoked or suspended member keeps access (Score: 6) - HIGH

**Mitigation Strategy:**

1. `private` helpers read `members` live; every policy calls them through `(select …)`.
2. Sign-in signs out a non-active member.

**Owner:** Maintainer · **Timeline:** E08 · **Status:** Planned · **Verification:** P0-003

#### R-010: Learner reads an answer key (Score: 6) - HIGH

**Mitigation Strategy:**

1. Keys live in admin-only `quiz_question_keys`.
2. The publish function refuses question content carrying a key field.
3. The scoring response carries feedback for the submitted choice only.

**Owner:** Maintainer · **Timeline:** E01 · **Status:** Planned · **Verification:** P0-005 (needs B-1)

#### R-015: Lesson publishes with an unmet rule (Score: 6) - HIGH

**Mitigation Strategy:**

1. The publish function checks every rule in `docs/features/lesson-publication.md` and the ADR-0016 content shapes.
2. It refuses with a custom SQLSTATE and the rule's name.

**Owner:** Maintainer · **Timeline:** E03 · **Status:** Planned · **Verification:** P1-001

#### R-017: Table without forced RLS or with an `anon` grant (Score: 6) - HIGH

**Mitigation Strategy:**

1. Every migration enables and forces RLS and states each grant (AD-11).
2. A catalog test fails the build on any gap.

**Owner:** Maintainer · **Timeline:** E08 first story · **Status:** Planned · **Verification:** P0-006

---

### Assumptions and Dependencies

#### Assumptions

1. [ASSUMPTION] Write refusals surface as Postgres errors with a SQLSTATE; read refusals as zero rows.
2. [ASSUMPTION] A suspended member reads no row, own `members` row included (C-2).
3. [ASSUMPTION] Studio's table editor and SQL editor act as the `postgres` role; a direct connection as that role reproduces them.
4. [ASSUMPTION] `files` and `lesson_sources` ship with the lesson form, not in the first migration. If either ships earlier, its policy tests move forward with it (AD-11).

#### Dependencies

1. B-1 to B-4 decided - before E08 red tests.
2. Local Supabase stack in CI - E08 first story.
3. A Cloud project and a self-hosted stack - release gate.

#### Risks to Plan

- **Risk**: B-4 stays open.
  - **Impact**: The lock and the publish rules are tested only through RLS-bound roles, which is the exact gap ADR-0019 names.
  - **Contingency**: Use the service client alone. It bypasses RLS like Studio but does not cover superuser behavior.

---

**End of Architecture Document.**

**Next Steps for Architecture Team:**

1. Decide B-1 to B-4; amend ADR-0018, ADR-0013 and the spine where noted.
2. Confirm C-1 to C-4.

**Next Steps for QA Team:**

1. Wait for B-1 to B-4.
2. Use [test-design-qa.md](test-design-qa.md) and [onda-handoff.md](onda-handoff.md).
3. Run `bmad-tea-framework`, then `bmad-tea-automate` red mode per story.
