---
title: Lead from the lesson summary to the next lesson
type: feature
ticket: ''
created: '2026-12-25'
status: built
baseline_revision: '98f2d441e656233502343d284c0be2516f9b72c7'
route: full
route_source: auto
risk: medium
review: quick
review_source: pinned
lenses_ran: [quick]
review_loop_iteration: 0
context:
  - AGENTS.md
  - docs/development-guide/implementation-rules.md
  - docs/testing/browser-tests.md
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The lesson summary leads Home. A learner with time left has no one-tap way to the next lesson.

**Approach:** Render the approved mock `LessonFinish` on the real summary. The next lesson is the main action and Home is the quiet one. The home page's rule picks the lesson.

**Success signal:** After the last activity, one tap opens the lesson that Home would offer.

## Boundaries & Constraints

**Always:** `chooseKeepLearning` picks the lesson, with the finished one as the last lesson. The course tile, its progress, the map link and the next lesson use one course: the first in list order that holds the lesson. Rewards stay one per line. Nothing starts by itself. `?from=` and `?new=` appear only on a rewarded completion.

**Never:** A second next-lesson rule, a query in a loop, a countdown, or a claim after a failed read.

## I/O & Edge-Case Matrix

| ID | Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----|----------|--------------|---------------------------|----------------|
| M1 | Next in course | First completion, course has an open stop | That stop leads, "Next lesson" | — |
| M2 | Started lesson | The next one has progress | "Keep learning" with its progress | — |
| M3 | Other course or loose | The course has no open stop, or no course holds the lesson | First unfinished listed lesson, "Suggested for you" | — |
| M4 | Course finished, quiz on | This completion finished it | Course headline, the quiz leads | — |
| M5 | Course finished, quiz off | Same, quiz off | Course headline, the M3 lesson leads | — |
| M6 | Repeat, or an older lesson reopened | Course already finished | Lesson headline, no quiz lead | — |
| M7 | Nothing left | Every listed lesson done | Home leads, "every lesson" line | — |
| M8 | Read failed | The list read returns an error | Home leads, no course, no claim | Logged by the read |
| M9 | Rewards read failed | The list read works | Next lesson leads, no reward line, no course headline | Logged by the read |
| M10 | Preview | Draft opened by its author | Home leads, no reward, exit to the draft | — |
| M11 | Shared by link | Lesson is in no list | First unfinished listed lesson, no course tile | — |
| M12 | Two courses hold it | List order differs from id order | Tile, map and next lesson use the first in list order | — |

</frozen-after-approval>

## Code Map

- `app/lessons/[lessonId]/summary/page.tsx` -- the production route
- `features/learning/components/lesson-finish.tsx` -- the approved view
- `features/learning/services/choose-keep-learning.ts` -- the home rule; gains the shared course lookup
- `features/learning/services/lesson-reads.ts` `listLessons` -- the one list read behind Home; gains `has_final_quiz`
- `features/learning/services/build-lesson-list.ts` -- counts stops with `isLessonDone`, the same rule as the map
- `features/ocean/services/ocean-reads.ts` `getSummaryRewards` -- rewards; gains the order of finished lessons
- `features/learning/services/course-reads.ts` `getLessonCourseId` -- picks by id; removed
- `app/studio/summary/` -- the mock

## Tasks & Acceptance

**Execution:**
- [x] `features/learning/services/finish-step.ts` -- pure decision with unit tests for M1 to M8, M11, M12
- [x] `features/ocean/services/ocean-reads.ts` -- return the finished lessons in order, so a reopened lesson claims nothing
- [x] `app/lessons/[lessonId]/summary/page.tsx` -- render `LessonFinish`; drop `getLessonCourseId`
- [x] `app/studio/` -- one set of states on the shared decision; retire `LessonSummary`
- [x] `messages/*.json` -- remove keys that nothing uses
- [x] `tests/e2e/` -- follow the new actions; prove the one tap in an existing journey
- [x] `docs/`, story 6.3 -- the rule on one page, links elsewhere, E06-REQ-10.2 marked

**Acceptance Criteria:**
- WHEN a learner finishes a lesson and another listed lesson is unfinished, the summary shall open it in one tap.
- WHEN the next-lesson title is long on a phone 320 to 360 px wide, the summary shall show the full title and keep the main action in view.

## Implementation Notes

- The brief of 2026-12-25 settled every product choice, so it stands for the approval at checkpoint 1.
- "This completion finished the course" needs three facts: the visit earned the lesson reward, every stop is done, and no lesson of the course was finished later. The rewards of an old lesson stay listed when it is reopened, so the reward alone would announce the course again.
- When a lesson finishes a second course that comes later in the list, the summary does not mention that course.

## Plan Change Log

## Review Triage Log

Quick pass, 2026-12-25: 2 medium, 4 low.

| Finding | Verdict | Route and evidence |
| --- | --- | --- |
| The lesson that closed the course announces it again when reopened | low | patch: the rewards persist by the same rule in `my-ocean.md`; the docs sentence was too broad |
| A course that later loses a lesson can look finished by an older one | low | rejected: rare, and the fix needs a history of the course |
| Quizzes first and a video last: the visit counts as a repeat, so the finished course is not announced | medium | fixed on 2026-12-25 in `rewardsOfCompletion`: activity on the day of the completion belongs to it, and a repeat starts on a later day |
| `getCompletion` had no test of its order | medium | patch: `features/ocean/__tests__/completion.test.ts` |
| The page test skipped the finished course | low | patch: one case added |
| Comments over the length rule | low | patch: shortened |

## Verification

**Commands:**
- `pnpm test:unit`, `pnpm typecheck`, `pnpm lint`, `pnpm check:format`, `pnpm check:messages`, `pnpm check:docs`, `pnpm check:react` -- expected: pass
- `pnpm test:integration`, `pnpm test:e2e` -- expected: pass, when the local stack runs
