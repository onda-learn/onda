---
title: 'Collect a treasure for finishing a course'
type: feature
ticket: ''
created: '2026-12-25'
status: done
baseline_revision: 'e8732635ace0fd338d5ff100589cad264bf0358a'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick, quick]
review_loop_iteration: 2
context: [docs/features/courses.md, docs/features/my-ocean.md, docs/workflows/take-lesson.md, docs/adr/0044-member-courses-and-lesson-readers.md, docs/adr/0045-learning-counts.md]
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem** Learners can open a sample chest only in Studio. Completing a course leaves no collectible in My Ocean.

**Approach** Connect the approved chest interaction to a private, persistent collection of 36 treasures. Use the three illustrated sets of jewels, relics and navigational finds.

**Success** A learner can finish a course, open a chest and find the same item in My Ocean after signing in again.

## Boundaries & Constraints

**Always** Respect course visibility and the existing completion rule. Preserve optional quizzes, lesson rewards, stars and reef growth. Keep each earned item through course edits and removal. Use English and Vietnamese.

**Never** Require a correct answer or quiz to claim. Expose another member's items, sell rewards, rank learners, or add duplicate prizes for a replay. Keep Studio fixtures and replay controls out of production.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|---|---|---|---|---|
| A | Finish | All stops done on a nonempty published readable map | Offer the chest even if the quiz is off | Reward failure leaves completion intact |
| B | Shared lesson | One lesson finishes two accessible courses | Each course has its own reward | Recover each through its map |
| C | Access | Empty, unfinished, draft, hidden or inaccessible course | No new award | Reject forged requests without revealing progress |
| D | Retry | Concurrent opens or lost response | Same persistent item for the same course | Retry safely |
| E | Collection | New course while items remain | One previously unseen item | Keep prior items if loading fails |
| F | Privacy | Access removed after award | Keep item and date, omit inaccessible course metadata | No broken link |

**Approved decisions** Include courses already complete at rollout. Reserve each item on completion, even if opened later. After 36 distinct items begin another cycle of 36, allowing repeats from previous cycles.

</frozen-after-approval>

## Code Map

- Approved PNG sheets in the local design library `~/.codex/generated_images/01a2accd-78d8-7031-8f5c-d2c884e4085f/` are `exec-d6b2ef4d-a5c0-40ea-9ab5-925f5e059bbc.png` (jewels), `exec-bd49255c-383a-47bb-bd9e-9ccd83dc71fb.png` (legends), `exec-1451ff17-8884-4f5f-9115-3d7470a21a9f.png` (navigation). Each has four columns and three rows. Package these original illustrations with the app.


- `features/learning/services/build-course-map.ts` computes nonempty completion. `course-reads.ts` selects only the first course for the summary link. Do not use that link as proof of eligibility.
- `supabase/migrations/20261224130000_learning_counts.sql` defines private.course_stops and private.finished_lesson. Check active membership, private.can_read_course and publication separately.
- `features/learning/components/course-map.tsx` renders PinnedAction. Preserve quiz and exit. `app/ocean/page.tsx` supplies MyOceanView. Keep collection loads independent of the reef.

## Tasks & Acceptance

**Execution**

- [x] Add failing tests under `features/ocean/services/__tests__/`, `features/ocean/services/__integration_tests__/` and `app/studio/_lib/__tests__/` for A–F, catalog coverage and concurrent awards.
- [x] Update `docs/features/{courses,my-ocean}.md`, `docs/workflows/take-lesson.md`, collection workflow and indexes. Document persistence and access in `docs/data-models/public/course-treasures.md` before the migration.
- [x] Add a migration under `supabase/migrations/` and update `server/supabase/database.types.ts`. Enforce caller-only reads and server-authorized writes. Serialize per learner and enforce one award per course.
- [x] Prepare 36 self-contained illustrations in `public/rewards/treasures/`. Map stable IDs to art and names in `features/ocean/` and `messages/{en,vi}.json`. Verify each against the approved sheets.
- [x] Promote the chest from `app/studio/course-treasure/` to `features/ocean/components/`. Add collection states to `app/studio/screens.ts`. Keep fixed results in Studio.
- [x] Wire `app/lessons/[lessonId]/summary/page.tsx`, `app/courses/[courseId]/` and `app/ocean/` to member-scoped reads and award actions. Support delayed opening, retry and return.
- [x] Cover the full journey in `tests/e2e/course-treasure.spec.ts` with a real local member.

**Acceptance Criteria**

- When learners reopen My Ocean, they shall see the same discoveries and dates.
- When a learner uses reduced motion, the chest shall reveal the result without shaking.
- When a learner opens each item, its localized name and corresponding illustration shall match.


## Implementation Notes

The progress trigger reserves each reward. The member RPC recovers missing awards and reveals only opened items. Local verification included the migration, concurrent opens, 37 courses, both languages and the production browser flow.

## Plan Change Log

Pass 1. Re-derive the reservation migration and collection reads. KEEP all passing UI, tests, art, existing API and privacy contracts. Only the two affected new files were set aside in local temporary storage. The earlier migration is already applied on local Supabase. Do not reset it or alter unrelated work. Verify new migration on isolated fresh schema or transactional test and use a safe forward local update as appropriate.

- Reserve when the final committed set of visible stops changes (including removal, publication, and membership where all work predates access). Reuse one set-based reservation algorithm for migration and edits. Avoid transient awards for intermediate edit states. Test completion by removal followed by revocation without a read.
- Never take transaction locks per learner during bulk backfill. Protect progress writes against timeout cancellation in the award trigger. Preserve concurrent reservation correctness and uniqueness.
- Read all results beyond PostgREST's 1,000 row limit, e.g. stable range pagination, with a test for older results.
- Update public function inventory and relation diagram in docs/data-models/README.md and docs/data-models/public/README.md.
- The earlier implementations are in /private/tmp/onda-941-first-pass/ for reference. Work from the current verified tree. Leave unrelated Vercel changes untouched.

Pass 2. The maintainer asked for these changes after the first build.

- Lay the 20 treasures opened last on the reef floor, on the home page and in My Ocean. Slight overlap is accepted.
- Show the collection as a compact grid of three columns. Move the date to the treasure's own screen.
- Start confetti and a recorded crowd cheer when the chest opens. Add a turning halo behind the prize.

## Review Triage Log

Quick pass 1. High 2, medium 2, low 1, false 0, maybe-false 0, unrelated 1.
- High, bad_plan. A course can finish between visits through changes in stops. The progress-only trigger misses it.
- Medium, bad_plan. The unpaged collection hides older awards beyond max_rows=1000.
- High, bad_plan. PostgreSQL excludes query_canceled from OTHERS, so timeout while waiting for the award lock can roll back progress.
- Medium, bad_plan. Backfill locks every learner until migration commit, exhausting the lock pool on large installations.
- Unrelated, outside this change. The Vercel author prompt belongs to another agent's prior commit. The user explicitly excluded its scripts and guides.
- Low, patch. Both treasure RPCs and both foreign keys are absent from the data model indexes. Include them in the next pass.

Quick pass 2. High 0, medium 2, low 3. All pass 1 findings confirmed fixed.
- Medium, patched. The reef floor followed the reservation date, so a late opening of an old chest moved other items. It now follows the opening date.
- Medium, patched. The upgrade scan held the trigger locks on the progress table. It now runs before the triggers are created, in the same file.
- Low, patched. Each collection read locked the learner row, and a failed recovery hid stored items. The read now locks only when a treasure is due and returns stored items after a failure.
- Low, patched. The home page contract omitted treasures.
- Low, partly deferred. A bulk change of placements repeats the check for each row. Drafts no longer lock learners. Deduplicate per course when a course editor ships.

## Design Notes

Share one presentation across Studio and production with injected destinations and outcomes. Keep stable item identity independent of translated labels. Keep the server authoritative even when a browser replays a stale request.

## Verification

- Run `pnpm test:unit app/studio features/learning features/ocean`, targeted integration tests and Playwright against local Supabase. Verify cross-member denial, retries and reload.
- Run `pnpm check:docs`, `pnpm check:migrations`, `pnpm check:messages`, `pnpm check:format`, `pnpm lint`, `pnpm typecheck`, `pnpm check:react` and `pnpm build`. Expect clean checks and a production build with Studio guarded.
- Check Studio and live flows at 320, 390 and 1200 px in both locales, including keyboard, reduced motion and optional quiz navigation.
